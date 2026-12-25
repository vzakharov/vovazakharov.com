import type { Glass } from '@/arcade/shared/glass';
import {
  begin,
  type Game,
  isUnderWay,
  type Standing,
  standingOf,
  type Tell,
  tick,
  TICKS,
  type World,
} from '@/arcade/entities/game';
import type { Mark, Picture } from '@/arcade/features/picture';
import type { Voice } from '@/arcade/features/sound';

/** What a play is made of: the game, how it is shown and heard, and the seed its luck is thrown from. */
export type Seat = {
  game: Game;
  picture: Picture;
  /** Null for a play in silence. */
  voice: Voice | null;
  seed: number;
  /** What the glass says over the board when `round` is won, and when the game is lost. */
  says: { won: (round: number) => string; lost: string };
};

/** What the hands do: one input for as long as the frame lasts, or one for each tick of a round. */
export type Hands = number | ((tick: number) => number);

export type Session = {
  /** Runs on by `seconds`. */
  run: (seconds: number, hands: Hands) => void;
  /** Paints it as it stands. */
  paint: (glass: Glass) => void;
  standing: () => Standing;
  isOver: () => boolean;
  dispose: () => void;
};

/** Seconds the glass is held between a round's end and what follows it. */
const HELD = 2.4;

/** Seconds the last glass stays before the machine is anybody's again. */
const PARTING = 4;

/** Seconds a flash is remembered. */
const FLASH = 1;

/** The world after a round's end: the next round, the same one with a life fewer, or null where none is left. */
function nextOf(game: Game, world: World, seed: number): World | null {
  const { status, round, score, lives } = standingOf(game, world);
  if (status === 'won') return begin(game, seed, round + 1, { score, lives });
  return lives > 1
    ? begin(game, seed, round, { score, lives: lives - 1 })
    : null;
}

/** One person's play, from the coin to the last life. */
export function sessionOf(seat: Seat): Session {
  const { game, picture, voice, seed, says } = seat;
  let world = begin(game, seed);
  /** What has happened, by the clock. */
  let marks: Array<{ of: Mark; at: number }> = [];
  let clock = 0;
  /** Ticks gone by that have not been run. */
  let owed = 0;
  /** Seconds since the round ended. */
  let over = 0;

  const tell: Tell = (what, kind, x, y) => {
    marks.push({ of: { what, kind, x, y, ago: 0 }, at: clock - owed / TICKS });
    voice?.hear(what, kind);
  };
  const ticked = (hands: Hands): void => {
    while (owed >= 1 && isUnderWay(world)) {
      owed -= 1;
      const input =
        typeof hands === 'number' ? hands : hands(standingOf(game, world).tick);
      tick(game, world, input, tell);
    }
  };
  const goOn = (): void => {
    if (over < HELD) return;
    const next = nextOf(game, world, seed);
    if (next === null) return;
    world = next;
    [over, owed, marks] = [0, 0, []];
  };
  /** What is written over the board. */
  const lineOver = ({ status, lives, round }: Standing): string | null => {
    if (status === 'playing') return null;
    if (status === 'won') return says.won(round);
    return lives > 1 ? null : says.lost;
  };

  return {
    run: (seconds, hands) => {
      clock += seconds;
      if (isUnderWay(world)) {
        owed += seconds * TICKS;
        ticked(hands);
        if (!isUnderWay(world)) over = owed / TICKS;
      } else {
        over += seconds;
        goOn();
      }
      voice?.follow(standingOf(game, world));
    },
    paint: (glass) => {
      marks = marks.filter(({ at }) => clock - at < FLASH);
      picture.paint(
        {
          show: 'game',
          seconds: clock,
          game,
          world,
          since: isUnderWay(world) ? Math.min(1, owed) : 1,
          marks: marks.map(({ of, at }) => ({ ...of, ago: clock - at })),
          over: lineOver(standingOf(game, world)),
        },
        glass,
      );
    },
    standing: () => standingOf(game, world),
    isOver: () =>
      !isUnderWay(world) &&
      over > PARTING &&
      nextOf(game, world, seed) === null,
    dispose: () => {
      voice?.stop();
    },
  };
}
