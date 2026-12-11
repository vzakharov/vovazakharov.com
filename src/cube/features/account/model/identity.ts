import { z } from 'zod';

import { BYTES_32, GOOGLE_CLIENT_ID } from '@/cube/shared/server-protocol';

/** The issuers Google signs its ID tokens as. */
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

/** Who a player is: the public ID the Worker made them, nothing of Google's. */
export const IDENTITY = z.object({ id: BYTES_32 });

export type Identity = z.infer<typeof IDENTITY>;

/**
 * The claims of a Google ID token the browser reads. The name and email it
 * also carries stay unread, as `/legal/privacy` promises.
 */
const CLAIMS = z.object({
  iss: z.enum(GOOGLE_ISSUERS),
  aud: z.literal(GOOGLE_CLIENT_ID),
  sub: z.string().min(1),
  exp: z.number(),
});

/** The text `segment` spells in base64url, decoded as UTF-8. */
function base64urlText(segment: string): string {
  const binary = atob(segment.replaceAll('-', '+').replaceAll('_', '/'));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0),
  );
}

/**
 * The Google account a Google ID token names, read at `ms` since the epoch:
 * the hint that keeps Drive's popup on the same account. Throws on a token
 * that is not one, is for another client or has expired. Its signature goes
 * unchecked: the Worker verifies it against Google's keys.
 */
export function subOfCredential(credential: string, ms: number): string {
  const payload = credential.split('.')[1];
  if (payload === undefined) throw new Error('Not a Google ID token');
  const claims = CLAIMS.parse(JSON.parse(base64urlText(payload)));
  if (claims.exp * 1000 <= ms) throw new Error('The Google sign-in expired');
  return claims.sub;
}
