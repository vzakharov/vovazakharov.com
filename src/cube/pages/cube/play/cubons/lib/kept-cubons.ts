import { z } from 'zod';

import { claimIn, type Cubon } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';

import { type Forgetting, storedIn, type Storing } from '../../../start';

/** Where a browser keeps what it does of the cubons of public ID `player`. */
const keyOf = (player: string): string => `cube.cubons/${player}`;

/** A cubon as it is while one player has it: back with them another time, it is another. */
const nameOf = ({ id, passed }: Cubon): string => `${id}/${String(passed)}`;

/** Whether the cubon of `claim` is none of those `still` with its giver, by ID. */
function isTaken(claim: string, still: ReadonlySet<string>): boolean {
  const cubon = claimIn(claim);
  return cubon !== null && !still.has(cubon.id);
}

const KEPT = z.object({
  /** Those the player has been told they have, each by its name. */
  told: z.array(z.string()),
  /** The claims they have made in this browser, less those on what they have been told is taken. */
  shared: z.array(z.string()),
});

/** What a browser keeps of a player's cubons. */
type KeptOf = z.infer<typeof KEPT>;

export const NOTHING_KEPT: KeptOf = { told: [], shared: [] };

/** What there is to tell a player of their cubons. */
type CubonNews = {
  /** The ones they have yet to hear they have. */
  sent: readonly Cubon[];
  /** The first claim made here that somebody has taken a cubon by, null where nobody has. */
  taken: string | null;
};

/**
 * What to tell a player of the `cubons` they have, given what was `kept` and
 * the IDs of all that are `still` with them, redeemed ones too: one they shared
 * here may have been redeemed by themselves, in another browser.
 */
export const cubonNews = (
  cubons: Held['cubons'],
  { told, shared }: KeptOf,
  still: ReadonlySet<string>,
): CubonNews => ({
  sent: cubons.filter((cubon) => !told.includes(nameOf(cubon))),
  taken: shared.find((claim) => isTaken(claim, still)) ?? null,
});

/**
 * What the player of public ID `playerOf` was told of their cubons and which
 * they shared, kept in the browser's storage, which `storageOf` answers with.
 * With nobody signed in there is none, and a storage that throws or is full
 * keeps it until the page closes.
 */
export function openKeptCubons(
  storageOf: () => Storing,
  playerOf: () => string | null,
) {
  const listeners = new Set<() => void>();
  const stored = storedIn(storageOf);
  const known = new Map<string, KeptOf>();

  const kept = (): KeptOf => {
    const player = playerOf();
    if (player === null) return NOTHING_KEPT;
    const had = known.get(player);
    if (had !== undefined) return had;
    const read = stored((storage) => {
      const text = storage.getItem(keyOf(player));
      return text === null ? null : KEPT.safeParse(JSON.parse(text)).data;
    }, null);
    const now = read ?? NOTHING_KEPT;
    known.set(player, now);
    return now;
  };

  const keep = (next: Partial<KeptOf>): void => {
    const player = playerOf();
    if (player === null) return;
    const now = { ...kept(), ...next };
    known.set(player, now);
    stored((storage) => {
      storage.setItem(keyOf(player), JSON.stringify(now));
    }, undefined);
    for (const hear of listeners) hear();
  };

  return {
    kept,
    /** The player has been told of every one of the `cubons` they have. */
    tell: (cubons: Held['cubons']): void => {
      keep({ told: cubons.map((cubon) => nameOf(cubon)) });
    },
    /** The player has been told that the cubon of `claim`, by whatever claims they made on it, is taken. */
    tellTaken: (claim: string): void => {
      const { shared } = kept();
      const id = claimIn(claim)?.id;
      keep({ shared: shared.filter((made) => claimIn(made)?.id !== id) });
    },
    /** The player has made `claim` here, for a link. */
    share: (claim: string): void => {
      const { shared } = kept();
      keep({ shared: [...new Set([...shared, claim])] });
    },
    onChange: (hear: () => void) => {
      listeners.add(hear);
      return () => {
        listeners.delete(hear);
      };
    },
    forget: ((player) => {
      known.delete(player);
      stored((storage) => {
        storage.removeItem(keyOf(player));
      }, undefined);
      for (const hear of listeners) hear();
    }) satisfies Forgetting['forget'],
  };
}
