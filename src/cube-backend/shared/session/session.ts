import { z } from 'zod';

import {
  base64url,
  base64urlBytes,
  BYTES_32,
} from '@/cube/shared/backend-protocol';

import { isKeyed, keyed } from '@/cube-backend/shared/crypto';

/** How long a session lasts from the last time its player showed up. */
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const CLAIMS = z.object({ publicId: BYTES_32, exp: z.number() });

/**
 * A session token for `publicId`, issued at `now`: its claims in base64url
 * JSON and their HMAC under `secret`, so only the Worker can make one.
 */
export async function sealed(
  secret: string,
  publicId: string,
  now: Date,
): Promise<string> {
  const claims: z.infer<typeof CLAIMS> = {
    publicId,
    exp: now.getTime() + SESSION_MS,
  };
  const body = base64url(new TextEncoder().encode(JSON.stringify(claims)));
  return `${body}.${await keyed(secret, 'session', body)}`;
}

/**
 * The public ID `session` was sealed for, or null where it has expired by
 * `now` or is none that `sealed` made under `secret`.
 */
export async function opened(
  secret: string,
  session: string,
  now: Date,
): Promise<string | null> {
  const [, body, mac] = /^([\w-]+)\.([\w-]{43})$/.exec(session) ?? [];
  if (body === undefined || mac === undefined) return null;
  if (!(await isKeyed(mac, secret, 'session', body))) return null;
  const text = new TextDecoder().decode(base64urlBytes(body));
  const { publicId, exp } = CLAIMS.parse(JSON.parse(text));
  return exp > now.getTime() ? publicId : null;
}
