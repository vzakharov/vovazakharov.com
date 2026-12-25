import type { Row as Scored } from '@/arcade/shared/scores';
import type { Held, Machine } from '@/arcade/widgets/machine';

import { type Stand, standIn } from './stand';

/** The machine somebody stands before, or is on their way to. */
export type Placed = { standsAt: number };

/** What a machine holds; null until it has been found. */
export type WithNullableGame = { game: Held | null };

/** A machine of the row that stands on the page. */
export type Standing = WithNullableGame & {
  readonly nth: number;
  readonly stand: Stand;
  /** Null until somebody has come to rest near it. */
  machine: Machine | null;
  /** Whether the sign over its glass says what it holds. */
  isSigned: boolean;
  /** Milliseconds since its title came up, of which only those count that it shows itself in, so that nothing on its glass leaps. */
  clock: number;
  /** When it is next to be painted, by the page's clock. */
  dueAt: number;
};

/** Milliseconds between two pictures of a machine nobody stands before, and while somebody plays beside it. */
const EACH = 110;
const EACH_ASIDE = 450;

/** The most milliseconds a machine's clock goes on in one picture. */
const LONGEST = 500;

/** How far from the front machines are asked what they hold: nearest first, ahead before behind. */
const NEAR = [0, 1, -1, 2, -2] as const;

/** How much further ahead of these what they hold is looked for. */
const AHEAD = [3, 4, 5, 6, 7, 8] as const;

/** `root` is the cabinet of the machine at `nth`; what comes back takes it away. */
export type CanStand = {
  stood: (nth: number, root: HTMLElement) => () => void;
};

export type Row = CanStand & {
  at: (nth: number) => Standing | undefined;
  /** Puts every cabinet where it is seen from `position`. */
  place: (position: number) => void;
  /** Has the machines about `standsAt` looked for, that one first. */
  seek: (standsAt: number) => void;
  /** Has the machine at `nth` looked for anew. */
  forget: (nth: number) => void;
  /** Shows `standing` as it is when nobody plays it, its title first. */
  rewind: (standing: Standing) => void;
  /** Paints one frame: the front one, unless `isInPlay`, and at most one more. */
  show: (frame: Frame) => void;
};

type Frame = Placed & {
  /** The page's clock, and how long the last frame took, in milliseconds. */
  clockNow: number;
  sinceLast: number;
  /** Whether somebody plays the machine in front, and paints it. */
  isInPlay: boolean;
  /** Whether the row stands still, and there is time for what takes long. */
  isStill: boolean;
};

type RowOf = {
  machineAt: (nth: number) => Machine;
  /** Has what machines hold looked for, the first of them first. */
  lookFor: (nths: readonly number[]) => void;
  /** What a machine holds has been found, or has changed. */
  onFound: (standing: Standing) => void;
  /** The scores players have put on the table of a game. */
  keptIn: (game: Held) => readonly Scored[];
};

export function rowOf({ machineAt, lookFor, onFound, keptIn }: RowOf): Row {
  const row = new Map<number, Standing>();

  const rewind = (standing: Standing): void => {
    standing.clock = 0;
  };
  /** Sees whether what `standing` holds has been found: making it takes a while the first time. */
  const look = (standing: Standing): void => {
    const game = standing.machine?.held() ?? null;
    if (game === null || game === standing.game) return;
    const isNew = game.text !== standing.game?.text;
    standing.game = game;
    if (isNew) {
      rewind(standing);
      standing.isSigned = false;
      standing.stand.wear(game.look);
    }
    onFound(standing);
  };
  const paint = (standing: Standing, gone: number): void => {
    const { machine, stand } = standing;
    if (machine === null) return;
    look(standing);
    const clock = standing.clock + Math.min(LONGEST, gone);
    standing.clock = clock;
    const { game } = standing;
    const kept = game === null ? [] : keptIn(game);
    stand.show((glass) => machine.show({ sinceTitleMs: clock }, glass, kept));
  };
  /** Lights the sign of a machine that has a name by now; whether there was one to light. */
  const sign = (standing: Standing): boolean => {
    const { game, machine, isSigned, stand } = standing;
    if (isSigned || game === null || machine === null) return false;
    const isLit = stand.sign(machine.marquee);
    standing.isSigned = isLit;
    return isLit;
  };

  return {
    stood: (nth, root) => {
      const stand = standIn(root);
      row.set(nth, {
        nth,
        stand,
        machine: null,
        game: null,
        isSigned: false,
        clock: 0,
        dueAt: 0,
      });
      return () => {
        row.delete(nth);
      };
    },
    at: (nth) => row.get(nth),
    place: (position) => {
      for (const { nth, stand } of row.values()) stand.place(nth - position);
    },
    seek: (standsAt) => {
      const near = NEAR.flatMap((off) => row.get(standsAt + off) ?? []);
      if (near.every(({ machine }) => machine !== null)) return;
      lookFor([
        ...near.map(({ nth }) => nth),
        ...AHEAD.map((off) => standsAt + off),
      ]);
      for (const standing of near) {
        standing.machine ??= machineAt(standing.nth);
      }
    },
    forget: (nth) => {
      const standing = row.get(nth);
      if (standing !== undefined) standing.machine = null;
    },
    rewind,
    show: ({ standsAt, clockNow: now, sinceLast, isInPlay, isStill }) => {
      const first = row.get(standsAt);
      const isMade = first?.game !== null;
      if (first !== undefined && !isInPlay && (isStill || isMade)) {
        paint(first, sinceLast);
      }
      // What takes long is done one to a frame.
      if (isStill && !isInPlay && first !== undefined && sign(first)) return;
      const others = [...row.values()].filter(({ nth }) => nth !== standsAt);
      if (isStill && !isInPlay && others.some((other) => sign(other))) return;
      const due = others
        .filter(({ game, dueAt }) => dueAt <= now && (isStill || game !== null))
        .toSorted((one, other) => one.dueAt - other.dueAt)[0];
      if (due === undefined) return;
      const each = isInPlay ? EACH_ASIDE : EACH;
      paint(due, due.dueAt === 0 ? 0 : now - due.dueAt + each);
      due.dueAt = now + each;
    },
  };
}
