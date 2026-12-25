import type { WithId } from '@/kernel/shared/typings';

import type {
  Location,
  News,
  Presence,
  Seated,
} from '@/cube/shared/backend-protocol';

import type { ServerLedger, WithPlace } from '@/cube-backend/entities/ledger';
import type { Seats } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';

import type { WithAfter } from './commits';

/** One socket and whoever is on it: `account` null while nobody is signed in. */
export type Guest = WithPlace &
  WithId & {
    send: (event: News | Presence | Seated) => void;
    /** Closes its socket, once the world is done with it. */
    leave: () => void;
    /** Its body, told of by its `id`, and what that does at an arcade machine. */
    body: ReturnType<Seats['join']>;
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

<<<<<<< HEAD
/** What knows where players are, and what hunts them. */
type Finding = WithLedger & {
  beings: Beings;
  players: ReadonlyMap<string, Player>;
};

/** Where `account` left, where a being hunts it and no other page of its has it walking. */
export function leftBy(
  account: string,
  { ledger, beings, players }: Finding,
): { left?: Location } {
  if (players.get(account)?.at || !beings.isHunted(account)) return {};
  const place = ledger.placeOf(account);
  return place === null || place.ashore ? {} : { left: place.pose };
}

/** What of the world has to know where a player is. */
type Knowing = Finding & WithClock & { after: Commits['after'] };
=======
/** Everybody who has a page open, by public ID, told of a change once it has held. */
export type WithPlayers = WithAfter & {
  players: ReadonlyMap<string, Player>;
};

/** What of the world has to know where a player is. */
type Knowing = WithLedger & WithClock & WithPlayers & { beings: Beings };
>>>>>>> origin/main

/** Has a player be at a pose they came to by no way that could be followed there. */
export type Carry = (account: string, pose: Location) => void;

export const carrying =
  ({ ledger, beings, players, clock, after }: Knowing): Carry =>
  (account, pose) => {
    const at = { pose, ashore: false };
    ledger.keepPlace(account, at);
    beings.whereabouts(account, pose, clock(), false);
    after(() => {
      const player = players.get(account);
      if (player === undefined) return;
      player.at = at;
      for (const guest of player.guests) {
        if (guest.at !== null) guest.at = at;
      }
    });
  };
