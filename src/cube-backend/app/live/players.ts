import type { WithId } from '@/kernel/shared/typings';

import type {
  Leaving,
  Location,
  News,
  Presence,
  Seated,
} from '@/cube/shared/backend-protocol';

import type {
  Place,
  ServerLedger,
  WithPlace,
} from '@/cube-backend/entities/ledger';
import type { Seats } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';

import type { WithAfter } from './commits';

/**
 * Whoever has signed in where their page already stood: `was` is where they had
 * been before that, null once they walk on, and for anybody else.
 */
export type WithPast = { was: Place | null };

/** One socket. */
type Line = WithId & {
  send: (event: News | Presence | Seated) => void;
  /** Closes its socket, once the world is done with it. */
  leave: () => void;
  /** Its body, told of by its `id`, and what that does at an arcade machine. */
  body: ReturnType<Seats['join']>;
};

/** One socket and whoever is on it: `account` null while nobody is signed in. */
export type Guest = Line &
  WithPlace &
  WithPast & {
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

/** Whoever is on a socket just opened, and has yet to say anything. */
export const stranger = (line: Line): Guest => ({
  ...line,
  greeted: false,
  account: null,
  mark: null,
  at: null,
  was: null,
  closed: false,
});

/** A player none of whose pages has said where they are. */
export const newcomer = (dead: boolean): Player => ({
  guests: new Set(),
  mover: null,
  at: null,
  keptAt: 0,
  dead,
});

/** The world's own ledger. */
export type WithLedger = { ledger: ServerLedger };

/** The world's time, in milliseconds since the epoch. */
export type WithClock = { clock: () => number };

/** Everybody who has a page open, by public ID. */
type Present = { players: ReadonlyMap<string, Player> };

/** The same, told of a change once it has held. */
export type WithPlayers = WithAfter & Present;

/** What of the world knows where a player is. */
type Finding = WithLedger & Present & { beings: Beings };

/** What of the world has to be told where one now is. */
type Knowing = Finding & WithClock & WithAfter;

/**
 * Where `account` left, or stands now where another page of its has it
 * walking, and whether a being hunts it.
 */
export function leftBy(
  account: string,
  { ledger, beings, players }: Finding,
): Leaving {
  const place = players.get(account)?.at ?? ledger.placeOf(account);
  if (place === null) return {};
  return place.ashore
    ? { isAshore: true }
    : { left: place.pose, isHunted: beings.isHunted(account) };
}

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
