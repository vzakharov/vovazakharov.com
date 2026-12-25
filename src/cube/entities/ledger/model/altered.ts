import type {
  Entry,
  Ledger,
  Matchbox,
  WithSold,
} from '@/cube/shared/backend-protocol';

/**
 * What players have changed in the world for good, each by `roomKey`. The
 * world anyone sees is a function of place, clock and this.
 */
export type Altered = WithSold & {
  /** The rooms whose find somebody has taken. */
  taken: ReadonlySet<string>;
  /**
   * The rooms whose mannequin somebody has set alight: to the beat of the one
   * standing there for good since, or null while it is out.
   */
  mannequins: ReadonlyMap<string, number | null>;
};

/** The world as players have changed it, read afresh each time. */
export type WithAltered = { altered: () => Altered };

export const UNALTERED: Altered = {
  taken: new Set(),
  sold: new Map(),
  mannequins: new Map(),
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
  };
}

/** What a player has about them: their cubles, and their matchboxes in the order they found or refilled them. */
export type Held = { balance: number; matchboxes: readonly Matchbox[] };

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
    matchboxes: own?.matchboxes ?? [],
    holdings: new Map(
      entries
        .filter(isAbout('room'))
        .filter(({ owner }) => owner === player)
        .map(({ room, mount }) => [room, mount]),
    ),
  };
}
