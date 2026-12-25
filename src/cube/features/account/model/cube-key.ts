import { z } from 'zod';

import {
  base64urlBytes,
  BYTES_32,
  digest,
} from '@/cube/shared/backend-protocol';

import { folder, folderOf } from './drive';

const FILE = 'cube.json';

/** What `cube.json` holds: the player's cube key. */
const HELD = z.object({ key: BYTES_32 }).nullable();

/** The cube key the player's Drive keeps, or null where it keeps none. */
export const keptKey = async (token: string): Promise<string | null> =>
  HELD.parse(await folder.read(token, FILE))?.key ?? null;

/**
 * The cube key under the live world's name, where a preview kept its own
 * before each world had a name to itself. Only ever read: it is the live cube's.
 */
export const olderKey = async (token: string): Promise<string | null> =>
  HELD.parse(await folderOf('live').read(token, FILE))?.key ?? null;

/** Keeps `key` in the player's Drive, over any key it kept before. */
export const keepKey = async (token: string, key: string): Promise<void> =>
  folder.write(token, FILE, { key });

/** What `key` is told from any other by, and not to be had back from. */
export const markOf = async (key: string): Promise<string> =>
  digest(base64urlBytes(key));
