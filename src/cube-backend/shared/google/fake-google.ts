import { mock } from 'node:test';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

/** The Google account behind `GOOD_TOKEN`. */
export const GOOD_SUB = '110169484474386276334';

/** A live token Google issued to the cube. */
export const GOOD_TOKEN = 'good-token';

/** A live token Google issued to another app. */
export const FOREIGN_TOKEN = 'foreign-token';

/** A token Google's check answers without naming an account. */
export const NAMELESS_TOKEN = 'nameless-token';

const INFO: Record<string, object> = {
  [GOOD_TOKEN]: { aud: GOOGLE_CLIENT_ID, sub: GOOD_SUB, expires_in: '3599' },
  [FOREIGN_TOKEN]: { aud: 'another-client', sub: GOOD_SUB },
  [NAMELESS_TOKEN]: { aud: GOOGLE_CLIENT_ID },
};

/**
 * Stands in for Google's token check at the HTTP boundary, for tests alone:
 * every `fetch` from here on answers for the tokens above, and as Google does
 * for any other, with a 400.
 */
export function fakeGoogle(): void {
  mock.method(globalThis, 'fetch', (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const info = INFO[url.searchParams.get('access_token') ?? ''];
    return info === undefined
      ? Response.json({ error: 'invalid_token' }, { status: 400 })
      : Response.json(info);
  });
}
