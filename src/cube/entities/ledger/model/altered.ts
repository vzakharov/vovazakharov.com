import {
  type CarriedCubon,
  type CarriedPen,
  type CarriedSheet,
  type Entry,
  type Hung,
  type Ledger,
  type Matchbox,
  NOBODYS_ID,
  type Tended,
  type WithSold,
} from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';

import { type Deeds, deedsIn } from './deeds';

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

/** When a drawing was pinned, in milliseconds since the epoch. */
type PinnedThen = { pinnedAt: number };

/** Which restroom's it is, by `roomKey`. */
export type OfRestroom = { restroom: string };

/** What tells a drawing from every other that ever hung: the key of its restroom, and when it was pinned there. */
export type PinnedThere = PinnedThen & OfRestroom;

/** Whether `hung` is that very drawing. */
export const isPinnedThere = (
  { restroom, pinnedAt }: PinnedThere,
  { room, receipt }: Hung,
): boolean => restroom === room && pinnedAt === receipt.at;

/** Who pinned a drawing, by public ID; none for one that hangs as nobody's. */
export type PinnedBy = { by?: string | undefined };

/** A drawing on a restroom's wall: when it was pinned and by whom, and what has become of it since. */
export type Pinned = Tended & PinnedThen & PinnedBy;

/** When what is drawn on it was last changed, which no two drawings of one restroom share. */
export const drawnWhen = ({ pinnedAt, redrawn }: Pinned): number =>
  redrawn ?? pinnedAt;

/**
 * What players have changed in the world for good, each by `roomKey`. The
 * world anyone sees is a function of place, clock and this.
 */
export type Altered = WithSold &
  Meddled &
  Emptied & {
    /** The restrooms taken by a drawing, one nobody is shown included. */
    drawings: ReadonlyMap<string, Pinned>;
  };

/** Whether the restroom of a key is somebody's by now, or has a drawing. */
export const isTakenIn =
  ({ sold, drawings }: Altered) =>
  (key: string): boolean =>
    sold.has(key) || drawings.has(key);

/** The key of the restroom whose drawing the creature of `name` climbs out of, null while there is none, or none it may. */
export function restroomWhere(
  { drawings }: Altered,
  name: string,
): string | null {
  for (const [room, { creature, fate }] of drawings)
    if (creature === name && fate === undefined) return room;
  return null;
}

/** The world as players have changed it, read afresh each time. */
export type WithAltered = { altered: () => Altered };

/** Told of the world as it stands at one instant. */
export type InWorld = { world: Altered };

/** The same, and of that instant. */
export type WorldAt = InWorld & AtEpoch;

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
        .map(({ room, seq, owner }) => [room, { seq, owner }]),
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
        .map(({ room, receipt, fate, redrawn, creature }) => [
          room,
          {
            pinnedAt: receipt.at,
            by: receipt.by === NOBODYS_ID ? undefined : receipt.by,
            fate,
            redrawn,
            creature,
          },
        ]),
    ),
  };
}

/**
 * What a player has about them: their cubles, those of them `reserved` for
 * drawings that are yet to come alive, which nothing else can be paid with and
 * `balance` leaves out, their matchboxes in the order they found or refilled
 * them, their pens and sheets of paper in the order they found them, and the
 * cubons they were given.
 */
export type Held = {
  balance: number;
  reserved: number;
  matchboxes: readonly Matchbox[];
  pens: readonly CarriedPen[];
  sheets: readonly CarriedSheet[];
  cubons: readonly CarriedCubon[];
};

/** Rooms bought, by `roomKey`. */
export type Holdings = ReadonlySet<string>;

/** All a player has: what they have about them, the rooms they bought, and what they left in rooms. */
export type Purse = Held & { holdings: Holdings; deeds: Deeds };

const pocketIn = (
  entries: readonly Entry[],
  player: string,
): About<'player'> | undefined =>
  entries.filter(isAbout('player')).find((own) => own.player === player);

const hungBy = (entries: readonly Entry[], player: string): Hung[] =>
  entries
    .filter(isAbout('drawing'))
    .filter(({ receipt }) => receipt.by === player);

/** The IDs of the cubons `entry` is about, whatever has become of each: one to redeem, a sheet of paper, or the drawing it paid for. */
export function cubonsIn(entry: Entry): string[] {
  if (entry.about === 'drawing')
    return entry.cubon === undefined ? [] : [entry.cubon];
  if (entry.about !== 'player') return [];
  const { cubons = [], hauntedSheets = [] } = entry;
  return [
    ...cubons.map(({ id }) => id),
    ...hauntedSheets.flatMap(({ cubon }) => cubon ?? []),
  ];
}

/** What `ledger` says the player of public ID `player` has. */
export function purseOf(ledger: Ledger, player: string): Purse {
  const entries = [...ledger.values()];
  const own = pocketIn(entries, player);
  return {
    balance: own?.balance ?? 0,
    reserved: hungBy(entries, player).reduce(
      (sum, { reserved }) => sum + reserved,
      0,
    ),
    matchboxes: own?.matchboxes ?? [],
    pens: own?.pens ?? [],
    sheets: own?.hauntedSheets ?? [],
    cubons: own?.cubons ?? [],
    holdings: new Set(
      entries
        .filter(isAbout('room'))
        .filter(({ owner }) => owner === player)
        .map(({ room }) => room),
    ),
    deeds: deedsIn(entries, player),
  };
}
