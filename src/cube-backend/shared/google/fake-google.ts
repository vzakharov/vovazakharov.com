import assert from 'node:assert/strict';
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

/** The cube's client secret, as this Google knows it. */
export const GOOGLE_SECRET = 'a-client-secret';

/** The code, and the verifier of its challenge, one sign-in came back with. */
export const GOOD_CODE = { code: 'good-code', verifier: 'v'.repeat(43) };

/** A refresh token Google honours. */
export const GOOD_REFRESH = 'good-refresh-token';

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
 * Google's token endpoint: `GOOD_CODE`, come back to the live site, and
 * `GOOD_REFRESH`, for the cube's client alone.
 */
function tokens(form: URLSearchParams): Response {
  const asked = Object.fromEntries(form);
  if (
    asked['client_id'] !== GOOGLE_CLIENT_ID ||
    asked['client_secret'] !== GOOGLE_SECRET
  )
    return Response.json({ error: 'invalid_client' }, { status: 401 });
  const grant = {
    access_token: GOOD_TOKEN,
    expires_in: 3599,
    scope: 'https://www.googleapis.com/auth/drive.appdata',
    token_type: 'Bearer',
  };
  if (
    asked['grant_type'] === 'refresh_token' &&
    asked['refresh_token'] === GOOD_REFRESH
  )
    return Response.json(grant);
  if (
    asked['grant_type'] === 'authorization_code' &&
    asked['code'] === GOOD_CODE.code &&
    asked['code_verifier'] === GOOD_CODE.verifier &&
    asked['redirect_uri'] === 'https://vovazakharov.com/cube/signed-in'
  )
    return Response.json({ ...grant, refresh_token: GOOD_REFRESH });
  return Response.json({ error: 'invalid_grant' }, { status: 400 });
}

/**
 * Stands in for Google at the HTTP boundary, for tests alone: every `fetch`
 * from here on answers the token check, Drive's `about` and the token endpoint
 * for what is above, and as Google does for any other.
 */
export function fakeGoogle(): void {
  mock.method(
    globalThis,
    'fetch',
    (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.pathname === '/token') {
        assert.ok(init?.body instanceof URLSearchParams);
        return tokens(init.body);
      }
      const bearer = new Headers(init?.headers).get('Authorization') ?? '';
      return url.hostname === 'oauth2.googleapis.com'
        ? tokenInfo(url.searchParams.get('access_token') ?? '')
        : driveAbout(bearer.replace(/^Bearer /, ''));
    },
  );
}
