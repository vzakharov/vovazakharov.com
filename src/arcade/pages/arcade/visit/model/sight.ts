import type { Played } from '@/arcade/features/shelf';
import type { Trouble } from '@/arcade/widgets/machine';

import type { Unread } from '../../language';
import type { Placed, WithNullableGame } from '../../row';

/** What is laid out beside the machine in front: its insides, or the tickets of the games played. */
export type Beside = 'nothing' | 'insides' | 'tickets';

/** Whether a machine holds what somebody said rather than its own. */
export type WhetherRewired = { isRewired: boolean };

/** Why the last sentence said is no game. */
export type WithNullableTrouble = { trouble: Trouble | null };

/** The games played here, the latest first. */
export type WithGames = { games: readonly Played[] };

type Found = WithNullableGame & WithNullableTrouble & WhetherRewired;

/** What of a visit the page says in words and buttons. */
export type Sight = Placed &
  Found &
  WithGames & {
    /** The one nearest to the middle of the hall while the row slides. */
    nearest: number;
    /** What the address asks for that makes no game, until they walk on. */
    unread: Unread | null;
    playing: 'nobody' | 'you' | 'expert';
    beside: Beside;
    isMuted: boolean;
    /** Whether the lights are out for a run down the hall. */
    isDark: boolean;
  };

/** What everybody sees on coming in. */
const DOORWAY: Sight = {
  standsAt: 1,
  nearest: 1,
  game: null,
  isRewired: false,
  trouble: null,
  unread: null,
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
