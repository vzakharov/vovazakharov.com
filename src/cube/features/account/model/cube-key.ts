import { z } from 'zod';

import {
  base64urlBytes,
  bytes32Schema,
  digest,
} from '@/cube/shared/backend-protocol';

import { folder } from './drive';

const FILE = 'cube.json';

/** What `cube.json` holds: the player's cube key. */
const heldSchema = z.object({ key: bytes32Schema }).nullable();

/** The cube key the player's Drive keeps, or null where it keeps none. */
export const keptKey = async (token: string): Promise<string | null> =>
  heldSchema.parse(await folder.read(token, FILE))?.key ?? null;

/** Keeps `key` in the player's Drive, over any key it kept before. */
export const keepKey = async (token: string, key: string): Promise<void> =>
  folder.write(token, FILE, { key });

/** A fingerprint of `key`, from which nobody can work the key out. */
export const markOf = async (key: string): Promise<string> =>
  digest(base64urlBytes(key));
