import type { Point as Spot } from '@/scene/shared/lib/plane';

import type { WithLives } from '../../design';
import {
  begin,
  blankWorld,
  type Carried,
  comeOut,
  copyWorld,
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

/** An act, and how things stand on its board. */
export type Played<Act> = { act: Act; board: World };

/** An act under way, as whoever looks at it finds it. */
export type Place<Act> = Played<Act> & {
  /** How it was before its last tick, for one with doors: where a player who loses in there comes out. */
  before: World | null;
  /** Where on its board the last door gone through was; null while none has been. */
  door: Spot | null;
  /** The one it is behind a door of. */
  out: Place<Act> | null;
};

/** One as it is run: its `lives` are what the player came into it with, by its beginning or back out of a door. */
type Scene<Act> = Place<Act> &
  WithLives & {
    /** How many of its doors have been gone through. */
    entered: number;
    out: Scene<Act> | null;
  };

/** How a whole game goes. */
export type Going = {
  /** The lives and the round are the game's, the rest is the act's. */
  standing: () => Standing;
  /** Whether the last life is spent, and nothing follows. */
  isLost: () => boolean;
};

export type Ticking<Act> = Going & {
  /** The act that is on: the same place for as long as it is, whatever goes on there. */
  now: () => Place<Act>;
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

/** What a play's luck is thrown from. */
export type WithLuck = {
  /** Null for the critic's own luck, and the board it knows behind every door, for its moves to fit. */
  seed: number | null;
};

/**
 * A game of `acts` from its beginning, all the luck in it drawn from `seed`. The
 * acts come round again once the last is won, each time harder. A life lost
 * behind a door puts the player back out of that door and of no other.
 */
export function runOf<Act extends Staged<Act>>(
  acts: readonly Act[],
  seed: WithLuck['seed'],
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
    carried: Carried | null,
    out: Scene<Act> | null,
  ): Scene<Act> => {
    const { game, inside } = act;
    const luck = seed ?? game.design.seed;
    const doors = seed === null ? 0 : (out?.entered ?? 0);
    const board = begin(game, luck, turnOf(round), carried, doors);
    const { lives } = standingOf(game, board);
    const before = inside === null ? null : blankWorld();
    return { act, board, lives, entered: 0, before, door: null, out };
  };
  let now = sceneOf(actOf(round), null, null);

  /** How the act that is on stands; one behind a door is lost with the first life. */
  const standing = (): Standing => {
    const { act, board, lives, out } = now;
    const stands = standingOf(act.game, board);
    const isThrownOut = out !== null && stands.lives < lives;
    return {
      ...stands,
      nthRound: round,
      status: isThrownOut ? 'lost' : stands.status,
    };
  };

  /** Takes the player through the door at `door`. */
  const enter = (scene: Scene<Act>, door: Spot): void => {
    const { act, board } = scene;
    if (act.inside === null) return;
    const { score, lives } = standingOf(act.game, board);
    now = sceneOf(act.inside, { score, lives }, scene);
    scene.entered += 1;
    scene.door = door;
  };

  /** Puts the player back out of what is behind a door. */
  const leave = (out: Scene<Act>, tell: Tell): void => {
    const { score, lives: left, status } = standing();
    const isWon = status === 'won';
    // A game lost by anything but a death costs one here.
    const lives = isWon || left < now.lives ? left : left - 1;
    if (!isWon && out.before !== null) copyWorld(out.before, out.board);
    comeOut(out.act.game, out.board, { score, lives, isWon }, tell);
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
    now: () => now,
    standing,
    tick: (input, tell) => {
      const scene = now;
      if (standing().status !== 'playing') return;
      const { act, board, before } = scene;
      if (before !== null) copyWorld(board, before);
      const doors: Spot[] = [];
      tick(act.game, board, input, (what, kind, x, y) => {
        if (what === 'enter') doors.push({ x, y });
        tell(what, kind, x, y);
      });
      const [door] = doors;
      if (door !== undefined) enter(scene, door);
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
      now = sceneOf(actOf(round), { score, lives }, null);
      return true;
    },
    isLost: () => now.out === null && !isUnderWay(now.board) && next() === null,
  };
}
