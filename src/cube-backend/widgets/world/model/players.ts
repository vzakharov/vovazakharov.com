import type { WithId } from '@/kernel/shared/typings';

import type { Heard, Leaving } from '@/cube/shared/backend-protocol';

import type { WithAfter } from '@/cube-backend/shared/sql';
import type {
  Place,
  WithLedger,
  WithPlace,
} from '@/cube-backend/entities/ledger';
import type { Seats } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';
import type {
  Answered,
<<<<<<< HEAD
=======
  Followed,
>>>>>>> origin/main
  Placing,
  WithPast,
} from '@/cube-backend/features/orders';

import type { WithClock } from './parts';

/** One socket. */
type Line = WithId & {
  send: (event: Heard) => void;
  /** Closes its socket, once the world is done with it. */
  leave: () => void;
  /** Its body, told of by its `id`, and what that does at an arcade machine. */
  body: ReturnType<Seats<Followed>['join']>;
};

/** One socket and whoever is on it: `account` null while nobody is signed in. */
export type Guest = Line &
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

<<<<<<< HEAD
/** Tells `guest` what came of what their page asked by the number `ask`. */
export function reply({ send }: Guest, ask: number, answer: Answered): void {
=======
/** Tells `guest` how what it asked for as `ask` came out. */
export function answers({ send }: Guest, ask: number, answer: Answered): void {
>>>>>>> origin/main
  const said = typeof answer === 'string' ? { denied: answer } : answer;
  send({ news: 'answer', ask, ...said });
}

/** A player none of whose pages has said where they are. */
export const newcomer = (dead: boolean): Player => ({
  guests: new Set(),
  mover: null,
  at: null,
  keptAt: 0,
  dead,
});

/** Everybody who has a page open, by public ID. */
type Present = { players: ReadonlyMap<string, Player> };

/** The same, told of a change once it has held. */
export type WithPlayers = WithAfter & Present;

/** What of the world knows where a player is. */
type Finding = WithLedger & Present & { beings: Beings };

/** What of the world has to be told where one now is. */
type Knowing = Finding & WithClock & WithAfter;

/** Where `account` stands, or stood when it was last anywhere; null for one who has never been. */
const placeOf = (
  account: string,
  { ledger, players }: WithLedger & Present,
): Place | null => players.get(account)?.at ?? ledger.placeOf(account);

/**
 * Where `account` left, or stands now where another page of its has it
 * walking, and whether a being hunts it.
 */
export function leftBy(account: string, world: Finding): Leaving {
  const place = placeOf(account, world);
  if (place === null) return {};
  return place.ashore
    ? { isAshore: true }
    : { left: place.pose, isHunted: world.beings.isHunted(account) };
}

export const placingIn = (world: Knowing): Placing => ({
  placeNow: (account) => placeOf(account, world),
  carry: (account, pose) => {
    const { ledger, beings, players, clock, after } = world;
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
  },
});
