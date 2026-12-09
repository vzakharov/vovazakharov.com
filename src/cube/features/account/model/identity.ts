import { z } from 'zod';

/**
 * The cube's Web client in Google Cloud project `vovazakharov-cube`. Public by
 * design: Google's sign-in button needs it in the page, and the token it
 * hands back names it as its audience.
 */
export const GOOGLE_CLIENT_ID =
  '18246550828-o6nqegsrcase97uu6v1hmcb24ogim57n.apps.googleusercontent.com';

/** The issuers Google signs its ID tokens as. */
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

/** Who a player is: their Google account's stable `sub`, and nothing else of it. */
export const IDENTITY = z.object({ id: z.string().min(1) });

export type Identity = z.infer<typeof IDENTITY>;

/**
 * The claims of a Google ID token the cube reads. The name and email it also
 * carries stay unread, as `/legal/privacy` promises.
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
 * The identity a Google ID token names, read at `ms` since the epoch. Throws
 * on a token that is not one, is for another client or has expired. Its
 * signature goes unchecked: nothing the browser holds can trust it, and
 * whatever must is the Worker's to verify against Google's keys.
 */
export function identityOfCredential(credential: string, ms: number): Identity {
  const payload = credential.split('.')[1];
  if (payload === undefined) throw new Error('Not a Google ID token');
  const claims = CLAIMS.parse(JSON.parse(base64urlText(payload)));
  if (claims.exp * 1000 <= ms) throw new Error('The Google sign-in expired');
  return { id: claims.sub };
}
