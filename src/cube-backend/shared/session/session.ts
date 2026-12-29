import { z } from 'zod';

import { BYTES_32 } from '@/cube/shared/backend-protocol';

import { claimsIn, keyed, signed } from '@/cube-backend/shared/crypto';

/** How long a session lasts from the last time its player showed up. */
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const BEARER = z.object({
  publicId: BYTES_32,
  /** `markOf` the cube key it was opened with, by which it can be ended. */
  mark: BYTES_32,
});

/** Whom a session is for. */
export type Bearer = z.infer<typeof BEARER>;

/**
 * What a session carries of the cube key hashing to `hash`. It is made of the
 * hash alone, which is all the account's record keeps, so retiring the key ends
 * its sessions without anybody learning whose they were.
 */
export const markOf = async (secret: string, hash: string): Promise<string> =>
  keyed(secret, 'mark', hash);

/** A session token for `bearer`, issued at `now`. */
export const sealed = async (
  secret: string,
  { publicId, mark }: Bearer,
  now: Date,
): Promise<string> =>
  signed(
    secret,
    'session',
    { publicId, mark },
    new Date(now.getTime() + SESSION_MS),
  );

/**
 * Whom `session` was sealed for, or null where it has expired by `now`, is
 * none that `sealed` made under `secret`, or carries no mark to end it by.
 */
export async function opened(
  secret: string,
  session: string,
  now: Date,
): Promise<Bearer | null> {
  const claims = await claimsIn(secret, 'session', session, now);
  return BEARER.safeParse(claims).data ?? null;
}
