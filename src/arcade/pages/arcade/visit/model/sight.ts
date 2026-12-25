import type { Played } from '@/arcade/features/shelf';
import type { Held, Trouble } from '@/arcade/widgets/machine';

/** What is laid out beside the machine in front: its insides, or the tickets of the games played. */
export type Beside = 'nothing' | 'insides' | 'tickets';

/** What of a visit the page says in words and buttons. */
export type Sight = {
  /** The machine somebody stands before, or is on their way to. */
  front: number;
  /** The one nearest to the middle of the hall while the row slides. */
  passing: number;
  /** What the one in front holds; null until it has been found. */
  held: Held | null;
  /** Whether it holds what somebody said rather than its own. */
  isRewired: boolean;
  /** Why the last sentence said is no game. */
  trouble: Trouble | null;
  playing: 'nobody' | 'you' | 'expert';
  beside: Beside;
  isMuted: boolean;
  /** Whether the lights are out for a run down the hall. */
  isDark: boolean;
  /** The games played here, the latest first. */
  games: readonly Played[];
};

/** What everybody sees on coming in. */
const DOORWAY: Sight = {
  front: 1,
  passing: 1,
  held: null,
  isRewired: false,
  trouble: null,
  playing: 'nobody',
  beside: 'nothing',
  isMuted: false,
  isDark: false,
  games: [],
};

const isShallowEqual = (one: object, other: object): boolean => {
  const others = new Map<string, unknown>(Object.entries(other));
  return Object.entries(one).every(([key, value]) =>
    Object.is(value, others.get(key)),
  );
};

export type SightStore = {
  now: () => Sight;
  subscribe: (listener: () => void) => () => void;
  /** Changes some of it, and says so where it is a change. */
  tell: (change: Partial<Sight>) => void;
};

export function sightStore(): SightStore {
  const listeners = new Set<() => void>();
  let sight = DOORWAY;
  return {
    now: () => sight,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tell: (change) => {
      const next = { ...sight, ...change };
      if (isShallowEqual(next, sight)) return;
      sight = next;
      for (const listener of listeners) listener();
    },
  };
}
