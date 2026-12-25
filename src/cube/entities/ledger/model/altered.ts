import type {
<<<<<<< HEAD:src/cube/entities/ledger/model/altered.ts
  Entry,
  Ledger,
  Matchbox,
  WithSold,
} from '@/cube/shared/backend-protocol';
=======
  CarriedPen,
  Entry,
  Ledger,
  Matchbox,
  Sheet,
} from '@/cube/shared/backend-protocol';

import type { Holdings, WithSold } from './sale';
>>>>>>> origin/main:src/cube/entities/world/model/altered.ts

/** What players have changed of what goes on in rooms by itself, each by `roomKey`. */
export type Meddled = {
  /**
   * The rooms whose mannequin somebody has set alight: to the beat of the one
   * standing there for good since, or null while it is out.
   */
  mannequins: ReadonlyMap<string, number | null>;
  /** The rooms somebody has picked a sheet of paper up in: to the beat of the last one. */
  sheets: ReadonlyMap<string, number>;
};

/** The rooms a thing that lay in them is gone from, each by `roomKey`. */
export type Emptied = {
  /** Those whose find somebody has taken. */
  taken: ReadonlySet<string>;
  /** Those whose pen somebody has taken. */
  pens: ReadonlySet<string>;
};

/**
 * What players have changed in the world for good, each by `roomKey`. The
 * world anyone sees is a function of place, clock and this.
 */
export type Altered = WithSold &
  Meddled &
  Emptied & {
    /** The restrooms with a drawing on the wall: to when it was pinned, in milliseconds since the epoch. */
    drawings: ReadonlyMap<string, number>;
  };

/** The world as players have changed it, read afresh each time. */
export type WithAltered = { altered: () => Altered };

export const UNALTERED: Altered = {
  taken: new Set(),
  sold: new Map(),
  mannequins: new Map(),
  sheets: new Map(),
  pens: new Set(),
  drawings: new Map(),
};

type About<Kind extends Entry['about']> = Extract<Entry, { about: Kind }>;

const isAbout =
  <Kind extends Entry['about']>(kind: Kind) =>
  (entry: Entry): entry is About<Kind> =>
    entry.about === kind;

/** The world as `ledger` leaves it. */
export function alteredBy(ledger: Ledger): Altered {
  const entries = [...ledger.values()];
  return {
    taken: new Set(entries.filter(isAbout('find')).map(({ room }) => room)),
    sold: new Map(
      entries
        .filter(isAbout('room'))
        .map(({ room, mount, owner }) => [room, { mount, owner }]),
    ),
    mannequins: new Map(
      entries
        .filter(isAbout('mannequin'))
        .map(({ room, beat }) => [room, beat]),
    ),
    sheets: new Map(
      entries
        .filter(isAbout('haunted-sheet'))
        .map(({ room, beat }) => [room, beat]),
    ),
    pens: new Set(entries.filter(isAbout('pen')).map(({ room }) => room)),
    drawings: new Map(
      entries
        .filter(isAbout('drawing'))
        .map(({ room, receipt }) => [room, receipt.at]),
    ),
  };
}

/**
 * What a player has about them: their cubles, those of them `reserved` for
 * drawings that are yet to come alive, which nothing else can be paid with and
 * `balance` leaves out, their matchboxes in the order they found or refilled
 * them, and their pens and sheets of paper in the order they found them.
 */
export type Held = {
  balance: number;
  reserved: number;
  matchboxes: readonly Matchbox[];
  pens: readonly CarriedPen[];
  sheets: readonly Sheet[];
};

/** Rooms bought, by `roomKey`, each where its sign hung. */
export type Holdings = ReadonlyMap<string, About<'room'>['mount']>;

/** All a player has: what they have about them, and the rooms they bought. */
export type Purse = Held & { holdings: Holdings };

/** What `ledger` says the player of public ID `player` has. */
export function purseOf(ledger: Ledger, player: string): Purse {
  const entries = [...ledger.values()];
  const own = entries
    .filter(isAbout('player'))
    .find((entry) => entry.player === player);
  return {
    balance: own?.balance ?? 0,
    reserved: entries
      .filter(isAbout('drawing'))
      .filter(({ receipt }) => receipt.by === player)
      .reduce((sum, { reserved }) => sum + reserved, 0),
    matchboxes: own?.matchboxes ?? [],
    pens: own?.pens ?? [],
    sheets: own?.hauntedSheets ?? [],
    holdings: new Map(
      entries
        .filter(isAbout('room'))
        .filter(({ owner }) => owner === player)
        .map(({ room, mount }) => [room, mount]),
    ),
  };
}
