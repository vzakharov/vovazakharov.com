import type { WithId } from '@/kernel/shared/typings';

import type {
  Leaving,
  News,
  Presence,
  Seated,
} from '@/cube/shared/backend-protocol';

<<<<<<< HEAD:src/cube-backend/app/live/players.ts
import type {
  Place,
  ServerLedger,
  WithPlace,
} from '@/cube-backend/entities/ledger';
=======
import type { WithAfter } from '@/cube-backend/shared/sql';
import type { WithLedger, WithPlace } from '@/cube-backend/entities/ledger';
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/widgets/world/model/players.ts
import type { Seats } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';
import type { Floor, WithClock } from '@/cube-backend/features/orders';

/**
 * Where somebody is, and, where they signed in with their page already there,
 * `was`: where they had been before that, null once they walk on.
 */
export type WithPast = WithPlace & { was: Place | null };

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

<<<<<<< HEAD:src/cube-backend/app/live/players.ts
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

=======
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/widgets/world/model/players.ts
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

<<<<<<< HEAD:src/cube-backend/app/live/players.ts
/** Where players are, and how one gets to be elsewhere. */
export type Placing = {
  placeNow: (account: string) => Place | null;
  /** Has a player be at a pose they came to by no way that could be followed there. */
  carry: (account: string, pose: Location) => void;
};

export const placingIn = (world: Knowing): Placing => ({
  placeNow: (account) => placeOf(account, world),
  carry: (account, pose) => {
    const { ledger, beings, players, clock, after } = world;
=======
export const carrying =
  ({ ledger, beings, players, clock, after }: Knowing): Floor['carry'] =>
  (account, pose) => {
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/widgets/world/model/players.ts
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
