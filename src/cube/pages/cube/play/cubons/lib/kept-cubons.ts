import { z } from 'zod';

import type { Cubon } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';

import { type Forgetting, storedIn, type Storing } from '../../../start';

/** Where a browser keeps what it does of the cubons of public ID `player`. */
const keyOf = (player: string): string => `cube.cubons/${player}`;

/** A cubon as it is while one player has it: back with them another time, it is another. */
const nameOf = ({ id, passed }: Cubon): string => `${id}/${String(passed)}`;

const keptSchema = z.object({
  /** Those the player has been told they have, each by its name. */
  told: z.array(z.string()),
});

/** What a browser keeps of a player's cubons. */
type KeptOf = z.infer<typeof keptSchema>;

export const NOTHING_KEPT: KeptOf = { told: [] };

/** Those of a player's `cubons` they have yet to be told they have. */
export const cubonsUntold = (
  cubons: Held['cubons'],
  { told }: KeptOf,
): readonly Cubon[] => cubons.filter((cubon) => !told.includes(nameOf(cubon)));

/**
 * Which cubons the player of public ID `playerOf` was told they have, kept in
 * the browser's storage, which `storageOf` answers with. With nobody signed in
 * there is none, and a storage that throws or is full keeps it until the page
 * closes.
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
      return text === null ? null : keptSchema.safeParse(JSON.parse(text)).data;
    }, null);
    const now = read ?? NOTHING_KEPT;
    known.set(player, now);
    return now;
  };

  const keep = (now: KeptOf): void => {
    const player = playerOf();
    if (player === null) return;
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
