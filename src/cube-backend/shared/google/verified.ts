import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

import {
  GOOGLE_CLIENT_ID,
  GOOGLE_ISSUERS,
} from '@/cube/shared/backend-protocol';

/** Where Google publishes the keys its ID tokens are signed with. */
const GOOGLE_KEYS_URL = new URL('https://www.googleapis.com/oauth2/v3/certs');

/** The one claim the Worker reads of a verified token. */
const CLAIMS = z.object({ sub: z.string().min(1) });

/**
 * Google's signing keys, fetched on first use and cached as their response
 * allows: one set per isolate serves every request it handles.
 */
export const googleKeys = (): JWTVerifyGetKey =>
  createRemoteJWKSet(GOOGLE_KEYS_URL);

/**
 * The Google account an ID token names, once its signature, issuer, audience
 * and expiry hold at `now`; throws otherwise.
 */
export async function verifiedSub(
  idToken: string,
  keys: JWTVerifyGetKey,
  now: Date,
): Promise<string> {
  const { payload } = await jwtVerify(idToken, keys, {
    algorithms: ['RS256'],
    audience: GOOGLE_CLIENT_ID,
    currentDate: now,
    issuer: [...GOOGLE_ISSUERS],
  });
  return CLAIMS.parse(payload).sub;
}
