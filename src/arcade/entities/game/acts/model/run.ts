import type { WithLives } from '../../design';
import {
  begin,
  blankWorld,
  type Carried,
  comeOut,
  copyWorld,
  type Happening,
  isUnderWay,
  type Standing,
  standingOf,
  type Tell,
  tick,
  type WithGame,
  type World,
} from '../../engine';

/** An act made ready to be played, with whatever else its player keeps by it. */
export type Staged<Act> = WithGame & { inside: Act | null };

/**
 * An act under way: its `lives` are what the player came into it with, by its
 * beginning or back out of a door, and `out` is the one it is behind a door of.
 */
type Scene<Act> = WithLives & {
  act: Act;
  state: World;
  /** How many of its doors have been gone through. */
  entered: number;
  /** How it was before its last tick, for one with doors: where a player who loses in there comes out. */
  before: World | null;
  out: Scene<Act> | null;
};

/** How a whole game goes. */
export type Going = {
  /** The lives and the round are the game's, the rest is the act's. */
  standing: () => Standing;
  /** Whether the last life is spent, and nothing follows. */
  isLost: () => boolean;
};

/** A game that goes on by ticks. */
export type Ticking<Act> = Going & {
  /** The act that is on, and how it stands. */
  now: () => { act: Act; world: World };
  /** Runs one tick on, with `input`, `PAD`'s bits, held on the panel. */
  tick: (input: number, tell: Tell) => void;
};

/**
 * A whole game under way, act after act and behind its doors; once an act is
 * over, no tick runs until `goOn`.
 */
export type Run<Act> = Ticking<Act> & {
  /** Goes on to what follows an act that is over; false where nothing does, the last life being spent. */
  goOn: (tell: Tell) => boolean;
};

/** Seeds between two games behind doors of one act: another lie of the same land behind each. */
const NEXT_DOOR = 101;

/**
 * A game of `acts` from its beginning, all its luck drawn from `seed`. The acts
 * come round again once the last is won, each time harder. A life lost behind
 * a door puts the player back out of that door and of no other. `apart` 0 has
 * every door open on the very same game, for moves that know no other.
 */
export function runOf<Act extends Staged<Act>>(
  acts: readonly Act[],
  seed: number,
  apart = NEXT_DOOR,
): Run<Act> {
  const actOf = (round: number): Act => {
    const act = acts[(round - 1) % acts.length];
    if (act === undefined) throw new Error('A game of no acts');
    return act;
  };
  /** How many times the acts have come round. */
  const turnOf = (round: number): number =>
    1 + Math.floor((round - 1) / acts.length);

  let round = 1;
  const sceneOf = (
    act: Act,
    own: number,
    carried: Carried | null,
    out: Scene<Act> | null,
  ): Scene<Act> => {
    const world = begin(act.game, own, turnOf(round), carried);
    const { lives } = standingOf(act.game, world);
    const before = act.inside === null ? null : blankWorld();
    return { act, state: world, lives, entered: 0, before, out };
  };
  let now = sceneOf(actOf(round), seed, null, null);

  /** How the act that is on stands; one behind a door is lost with the first life. */
  const standing = (): Standing => {
    const { act, state: world, lives, out } = now;
    const stands = standingOf(act.game, world);
    const isThrownOut = out !== null && stands.lives < lives;
    return {
      ...stands,
      nthRound: round,
      status: isThrownOut ? 'lost' : stands.status,
    };
  };

  const enter = (scene: Scene<Act>): void => {
    const { act, state: world, entered } = scene;
    if (act.inside === null) return;
    const { score, lives } = standingOf(act.game, world);
    scene.entered += 1;
    const own = seed + entered * apart;
    now = sceneOf(act.inside, own, { score, lives }, scene);
  };

  /** Puts the player back out of what is behind a door. */
  const leave = (out: Scene<Act>, tell: Tell): void => {
    const { score, lives: left, status } = standing();
    const isWon = status === 'won';
    // A game lost by anything but a death costs one here.
    const lives = isWon || left < now.lives ? left : left - 1;
    if (!isWon && out.before !== null) copyWorld(out.before, out.state);
    comeOut(out.act.game, out.state, { score, lives, isWon }, tell);
    // With none left, every door on the way out is lost as well.
    if (lives > 0) out.lives = lives;
    now = out;
  };

  const next = (): { round: number; lives: number } | null => {
    const { status, lives } = standing();
    if (status === 'won') return { round: round + 1, lives };
    return lives > 1 ? { round, lives: lives - 1 } : null;
  };

  return {
    now: () => {
      const { act, state: world } = now;
      return { act, world };
    },
    standing,
    tick: (input, tell) => {
      const scene = now;
      if (standing().status !== 'playing') return;
      const { act, state: world, before } = scene;
      if (before !== null) copyWorld(world, before);
      const heard = new Set<Happening>();
      tick(act.game, world, input, (what, ...where) => {
        heard.add(what);
        tell(what, ...where);
      });
      if (heard.has('enter')) enter(scene);
    },
    goOn: (tell) => {
      if (now.out !== null) {
        leave(now.out, tell);
        return true;
      }
      const after = next();
      if (after === null) return false;
      const { score } = standing();
      const { lives } = after;
      ({ round } = after);
      now = sceneOf(actOf(round), seed, { score, lives }, null);
      return true;
    },
    isLost: () => now.out === null && !isUnderWay(now.state) && next() === null,
  };
}
