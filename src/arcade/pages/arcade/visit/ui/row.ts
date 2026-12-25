import type { Held, Machine } from '@/arcade/widgets/machine';

import { type Stand, standIn } from './stand';

/** A machine of the row that stands on the page. */
export type Standing = {
  readonly nth: number;
  readonly stand: Stand;
  /** Null until somebody has come to rest near it. */
  machine: Machine | null;
  held: Held | null;
  /** Whether the sign over its glass says what it holds. */
  isSigned: boolean;
  /** What its clock says, which goes only while it shows itself, so that nothing on its glass leaps. */
  clock: number;
  /** When it is next to be painted, by the page's clock. */
  dueAt: number;
};

/** Milliseconds between two pictures of a machine nobody stands before, and while somebody plays beside it. */
const EACH = 110;
const EACH_ASIDE = 450;

/** The most milliseconds a machine's clock goes on in one picture. */
const LONGEST = 500;

/** How far from the front a machine is looked for: nearest first, ahead before behind. */
const NEAR = [0, 1, -1, 2, -2] as const;

export type Row = {
  /** `root` is the cabinet of the machine at `nth`; what comes back takes it away. */
  stood: (nth: number, root: HTMLElement) => () => void;
  at: (nth: number) => Standing | undefined;
  /** Puts every cabinet where it is seen from `position`. */
  place: (position: number) => void;
  /** Has the machines about `front` looked for, that one first. */
  seek: (front: number) => void;
  /** Has the machine at `nth` looked for anew. */
  forget: (nth: number) => void;
  /** Shows `standing` as it is when nobody plays it, its title first. */
  rewind: (standing: Standing, now: number) => void;
  /** Paints one frame: the front one, unless `isBusy` with a play, and at most one more. */
  show: (frame: Frame) => void;
};

type Frame = {
  front: number;
  /** The page's clock, and how long the last frame took, in milliseconds. */
  now: number;
  gone: number;
  /** Whether somebody plays the machine in front, and paints it. */
  isBusy: boolean;
  /** Whether the row stands still, and there is time for what takes long. */
  isStill: boolean;
};

type RowOf = {
  /** The machine at `nth`. */
  machineAt: (nth: number) => Machine;
  /** Says which machines are wanted first, the nearest first. */
  prefer: (nths: readonly number[]) => void;
  /** What a machine holds has been found, or has changed. */
  onFound: (standing: Standing) => void;
};

export function rowOf({ machineAt, prefer, onFound }: RowOf): Row {
  const row = new Map<number, Standing>();

  const rewind = (standing: Standing, now: number): void => {
    standing.clock = standing.machine?.turnedAt(now) ?? now;
  };
  /** Sees whether what `standing` holds has been found: making it takes a while the first time. */
  const look = (standing: Standing, now: number): void => {
    const held = standing.machine?.held() ?? null;
    if (held === null || held === standing.held) return;
    const isNew = held.text !== standing.held?.text;
    standing.held = held;
    if (isNew) {
      rewind(standing, now);
      standing.isSigned = false;
      standing.stand.wear(held.look);
    }
    onFound(standing);
  };
  const paint = (standing: Standing, now: number, gone: number): void => {
    const { machine, stand } = standing;
    if (machine === null) return;
    look(standing, now);
    const clock = standing.clock + Math.min(LONGEST, gone);
    standing.clock = clock;
    stand.show((glass) => {
      machine.show(clock, glass);
    });
  };
  /** Lights the sign of a machine that has a name by now; whether there was one to light. */
  const sign = (standing: Standing): boolean => {
    const { held, machine, isSigned, stand } = standing;
    if (isSigned || held === null || machine === null) return false;
    stand.sign(machine.marquee);
    standing.isSigned = true;
    return true;
  };

  return {
    stood: (nth, root) => {
      const stand = standIn(root);
      row.set(nth, {
        nth,
        stand,
        machine: null,
        held: null,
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
    seek: (front) => {
      const near = NEAR.flatMap((off) => row.get(front + off) ?? []);
      if (near.every(({ machine }) => machine !== null)) return;
      prefer(near.map(({ nth }) => nth));
      for (const standing of near) {
        standing.machine ??= machineAt(standing.nth);
      }
    },
    forget: (nth) => {
      const standing = row.get(nth);
      if (standing !== undefined) standing.machine = null;
    },
    rewind,
    show: ({ front, now, gone, isBusy, isStill }) => {
      const first = row.get(front);
      const isMade = first?.held !== null;
      if (first !== undefined && !isBusy && (isStill || isMade)) {
        paint(first, now, gone);
      }
      // What takes long is done one to a frame.
      if (isStill && !isBusy && first !== undefined && sign(first)) return;
      const others = [...row.values()].filter(({ nth }) => nth !== front);
      if (isStill && !isBusy && others.some((other) => sign(other))) return;
      const due = others
        .filter(({ held, dueAt }) => dueAt <= now && (isStill || held !== null))
        .toSorted((one, other) => one.dueAt - other.dueAt)[0];
      if (due === undefined) return;
      const each = isBusy ? EACH_ASIDE : EACH;
      paint(due, now, due.dueAt === 0 ? 0 : now - due.dueAt + each);
      due.dueAt = now + each;
    },
  };
}
