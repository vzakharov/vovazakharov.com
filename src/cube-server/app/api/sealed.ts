import { base64url } from '@/cube/shared/server-protocol';

import { keyed } from '@/cube-server/shared/crypto';

/** How long a session lasts. */
const SESSION_MS = 12 * 60 * 60 * 1000;

/**
 * A session token for `publicId`, issued at `now`: its claims in base64url
 * JSON and their HMAC under `secret`, so only the Worker can make one.
 */
export async function sealed(
  secret: string,
  publicId: string,
  now: Date,
): Promise<string> {
  const claims = JSON.stringify({ publicId, exp: now.getTime() + SESSION_MS });
  const body = base64url(new TextEncoder().encode(claims));
  return `${body}.${await keyed(secret, 'session', body)}`;
}
