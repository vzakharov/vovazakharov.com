import { z } from 'zod';

import type { Cubon } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';

import { type Forgetting, storedIn, type Storing } from '../../../start';

/** Where a browser keeps what it does of the cubons of public ID `player`. */
const keyOf = (player: string): string => `cube.cubons/${player}`;

/** A cubon as it is while one player has it: back with them another time, it is another. */
const nameOf = ({ id, passed }: Cubon): string => `${id}/${String(passed)}`;

/** The ID of the cubon `name` names. */
const idIn = (name: string): string => name.slice(0, name.lastIndexOf('/'));

const KEPT = z.object({
  /** Those the player has been told they have. */
  told: z.array(z.string()),
  /** Those they made a link to in this browser, and have not been told are gone. */
  shared: z.array(z.string()),
});

/** What a browser keeps of a player's cubons, each by its name. */
type KeptOf = z.infer<typeof KEPT>;

export const NOTHING_KEPT: KeptOf = { told: [], shared: [] };

/** What there is to tell a player of their cubons. */
type CubonNews = {
  /** The ones they have yet to hear they have. */
  sent: readonly Cubon[];
  /** Whether somebody has taken one by a link made here. */
  isTaken: boolean;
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
  isTaken: shared.some((name) => !still.has(idIn(name))),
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
    /** The player has been told that what they shared here is taken, all but what is `still` with them. */
    tellTaken: (still: ReadonlySet<string>): void => {
      const { shared } = kept();
      keep({ shared: shared.filter((name) => still.has(idIn(name))) });
    },
    /** The player has made a link to `cubon` here. */
    share: (cubon: Cubon): void => {
      const { shared } = kept();
      keep({ shared: [...new Set([...shared, nameOf(cubon)])] });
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
