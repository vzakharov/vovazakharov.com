import type { Carries, Entry, Ledger } from '@/cube/shared/backend-protocol';

import type { Mounted } from './mount';
import type { Holdings } from './sale';

/** A room somebody has bought: its sign, and the public ID it went to. */
type Sold = Mounted & { owner: string };

/**
 * What players have changed in the world for good, each by `roomKey`. The
 * world anyone sees is a function of place, clock and this.
 */
export type Altered = {
  /** The rooms whose matchbox somebody has taken. */
  taken: ReadonlySet<string>;
  sold: ReadonlyMap<string, Sold>;
  /**
   * The rooms no mannequin comes and goes in any more: to the beat of the one
   * standing there for good, or null while it is out.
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
    taken: new Set(entries.filter(isAbout('matchbox')).map(({ room }) => room)),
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

/** A player's cubles. */
type Funded = { balance: number };

/** A player's cubles, and the rooms they bought. */
export type Wallet = Funded & { holdings: Holdings };

/** What a player has about them: their cubles, and their things. */
export type Held = Funded & { carries: Carries };

/** All a player has: the wallet, and what they carry. */
export type Purse = Wallet & Held;

/** What `ledger` says the player of public ID `player` has. */
export function purseOf(ledger: Ledger, player: string): Purse {
  const entries = [...ledger.values()];
  const own = entries
    .filter(isAbout('player'))
    .find((entry) => entry.player === player);
  return {
    balance: own?.balance ?? 0,
    carries: own?.carries ?? {},
    holdings: new Map(
      entries
        .filter(isAbout('room'))
        .filter(({ owner }) => owner === player)
        .map(({ room, mount }) => [room, mount]),
    ),
  };
}
