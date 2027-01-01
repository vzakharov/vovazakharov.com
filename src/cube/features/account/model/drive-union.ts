import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { pack, unpack } from '@/cube/shared/console';
import {
  isEmpty,
  type Kept,
  keptCopySchema,
  mergeKept,
  newTo,
  type Settings,
  taking,
} from '@/cube/shared/keeping';

import { folder } from './drive';

const FILE = 'kept.json';

/** What `kept.json` holds: everything kept, as `pack` packs it. */
const heldSchema = z.object({ kept: z.string() }).nullable();

/** Deletes the Drive's copy of everything kept. */
export const dropKept = async (drive: string): Promise<void> =>
  folder.drop(drive, FILE);

/** Whatever is of one player, by their public ID. */
export type WithPlayer = { player: string };

/** Whose two copies to make one of, `drive` being the token to their Drive. `isLast` asks for `both` as well. */
export type UnionAsked = WithPlayer & { drive: string; isLast: boolean };

/**
 * What came of it: the settings among what this browser gained, null where it
 * gained nothing, and all that both copies now hold, null unless asked for: a
 * long walk takes a page several frames to be handed.
 */
export type Union = { gained: Settings | null; both: Kept | null };

/**
 * Makes one of the player's two copies. The Drive's is read and merged in
 * before it is written, so two devices never drop each other's walks.
 */
export async function united({
  drive,
  player,
  isLast,
}: UnionAsked): Promise<Union> {
  const packed = heldSchema.parse(await folder.read(drive, FILE));
  const theirs = keptCopySchema.parse(
    packed === null ? {} : await unpack(packed.kept),
  );
  const merged = await mergeKept(player, theirs);
  if (merged === null) return { gained: null, both: null };
  const { held, gained } = merged;
  const lacked = newTo(theirs, held);
  const both = taking(theirs, lacked);
  if (!isEmpty(lacked))
    await folder.write(drive, FILE, { kept: await pack(both) });
  return {
    gained: isEmpty(gained) ? null : pick(gained, 'switches', 'voices'),
    both: isLast ? both : null,
  };
}
