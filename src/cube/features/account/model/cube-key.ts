import { z } from 'zod';

import { base64url, BYTES_32 } from '@/cube/shared/backend-protocol';

import { readFile, writeFile } from './drive';

const FILE = 'cube.json';

/** What `cube.json` holds: the player's cube key. */
const HELD = z.object({ key: BYTES_32 }).nullable();

/** The cube key the player's Drive keeps, or null where it keeps none. */
export const keptKey = async (token: string): Promise<string | null> =>
  HELD.parse(await readFile(token, FILE))?.key ?? null;

/** Keeps `key` in the player's Drive, over any key it kept before. */
export const keepKey = async (token: string, key: string): Promise<void> =>
  writeFile(token, FILE, { key });

/** A new cube key: 32 random bytes. */
export const freshKey = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));
