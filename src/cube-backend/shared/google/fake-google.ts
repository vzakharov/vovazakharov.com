import { mock } from 'node:test';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

/** The Google account behind `GOOD_TOKEN`, as Drive names it. */
export const GOOD_GOOGLE_ID = '01234567890123456789';

/** A live token Google issued to the cube. */
export const GOOD_TOKEN = 'good-token';

/** A live token Google issued to another app. */
export const FOREIGN_TOKEN = 'foreign-token';

/** A token issued to the cube while Drive is failing. */
export const DRIVE_DOWN_TOKEN = 'drive-down-token';

const AUDIENCES: Record<string, string> = {
  [GOOD_TOKEN]: GOOGLE_CLIENT_ID,
  [FOREIGN_TOKEN]: 'another-client',
  [DRIVE_DOWN_TOKEN]: GOOGLE_CLIENT_ID,
};

/** Google's token check: the token's client, or a 400 for a token it does not know. */
function tokenInfo(token: string): Response {
  const aud = AUDIENCES[token];
  return aud === undefined
    ? Response.json({ error: 'invalid_token' }, { status: 400 })
    : Response.json({ aud, scope: 'drive.appdata', expires_in: '3599' });
}

/** Drive's `about`: the token's account, or a 401 for a token it does not know. */
function driveAbout(token: string): Response {
  if (token === DRIVE_DOWN_TOKEN) return new Response(null, { status: 503 });
  return AUDIENCES[token] === undefined
    ? Response.json({ error: { code: 401 } }, { status: 401 })
    : Response.json({ user: { permissionId: GOOD_GOOGLE_ID } });
}

/**
 * Stands in for Google at the HTTP boundary, for tests alone: every `fetch`
 * from here on answers the token check and Drive's `about` for the tokens
 * above, and as Google does for any other.
 */
export function fakeGoogle(): void {
  mock.method(
    globalThis,
    'fetch',
    (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      const bearer = new Headers(init?.headers).get('Authorization') ?? '';
      return url.hostname === 'oauth2.googleapis.com'
        ? tokenInfo(url.searchParams.get('access_token') ?? '')
        : driveAbout(bearer.replace(/^Bearer /, ''));
    },
  );
}
