import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import { mock } from 'node:test';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

/** A moment the fake Google's tokens are fresh at. */
export const NOW = new Date(Date.UTC(2026, 11, 11));

/** The claims of a good token for the cube, issued at `NOW`. */
export const GOOD_CLAIMS = {
  iss: 'https://accounts.google.com',
  aud: GOOGLE_CLIENT_ID,
  sub: '110169484474386276334',
  iat: NOW.getTime() / 1000,
  exp: NOW.getTime() / 1000 + 3600,
  email: 'someone@example.com',
} satisfies JWTPayload;

type FakeGoogle = {
  /** A token carrying `claims`, signed by the key the fake serves. */
  token: (claims: JWTPayload) => Promise<string>;
  /** A token signed by a key nobody serves. */
  forged: (claims: JWTPayload) => Promise<string>;
};

const signed = async (claims: JWTPayload, key: CryptoKey): Promise<string> =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .sign(key);

/**
 * Stands in for Google at the HTTP boundary, for tests alone: every `fetch`
 * from here on gets a key set holding one key this made, so a token it signs
 * verifies.
 */
export async function fakeGoogle(): Promise<FakeGoogle> {
  const served = await generateKeyPair('RS256');
  const stranger = await generateKeyPair('RS256');
  mock.method(globalThis, 'fetch', async () => {
    const jwk = await exportJWK(served.publicKey);
    return Response.json({ keys: [{ ...jwk, kid: 'test', alg: 'RS256' }] });
  });
  return {
    token: async (claims) => signed(claims, served.privateKey),
    forged: async (claims) => signed(claims, stranger.privateKey),
  };
}
