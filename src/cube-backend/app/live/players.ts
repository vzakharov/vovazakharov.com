import type { WithId } from '@/kernel/shared/typings';

import type { Location, News, Presence } from '@/cube/shared/backend-protocol';

import type { ServerLedger, WithPlace } from '@/cube-backend/entities/ledger';
import type { Rooms } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';

import type { Commits } from './commits';

/** One socket and whoever is on it: `account` null while nobody is signed in. */
export type Guest = WithPlace &
  WithId & {
    send: (event: News | Presence) => void;
    /** Closes its socket, once the world is done with it. */
    leave: () => void;
    /** Its body, told of by its `id`. */
    body: ReturnType<Rooms['join']>;
    /** Whether it said hello, and so is told what changes. */
    greeted: boolean;
    account: string | null;
    /** The mark of the cube key its session was opened with. */
    mark: string | null;
    closed: boolean;
  };

/** A signed-in player with a socket open, or several. */
export type Player = WithPlace & {
  guests: Set<Guest>;
  /** The one of them that moved last. */
  mover: Guest | null;
  /** When the last move of any of them was last written down. */
  keptAt: number;
  /** Whether a death waits for them, their body gone until they rise. */
  dead: boolean;
};

/** The world's own ledger. */
export type WithLedger = { ledger: ServerLedger };

/** The world's time, in milliseconds since the epoch. */
export type WithClock = { clock: () => number };

/** What of the world has to know where a player is. */
type Knowing = WithLedger &
  WithClock & {
    beings: Beings;
    players: ReadonlyMap<string, Player>;
    after: Commits['after'];
  };

/** Has a player be at a pose they came to by no way that could be followed there. */
export type Carry = (account: string, pose: Location) => void;

export const carrying =
  ({ ledger, beings, players, clock, after }: Knowing): Carry =>
  (account, pose) => {
    const at = { pose, ashore: false };
    ledger.keepPlace(account, at);
    // Gone and come again: straight from one floor to the next reads as a fall.
    beings.whereabouts(account, pose, clock(), true);
    beings.whereabouts(account, pose, clock(), false);
    after(() => {
      const player = players.get(account);
      if (player === undefined) return;
      player.at = at;
      for (const guest of player.guests) guest.at = at;
    });
  };
