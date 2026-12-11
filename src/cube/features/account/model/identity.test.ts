import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

import { subOfCredential } from './identity';

const NOW = Date.UTC(2026, 11, 9);

const base64url = (text: string): string =>
  Buffer.from(text).toString('base64url');

/** An unsigned token carrying `claims`, as the browser reads one. */
const tokenOf = (claims: Record<string, unknown>): string =>
  [
    base64url(JSON.stringify({ alg: 'RS256' })),
    base64url(JSON.stringify(claims)),
    'signature',
  ].join('.');

const CLAIMS = {
  iss: 'https://accounts.google.com',
  aud: GOOGLE_CLIENT_ID,
  sub: '110169484474386276334',
  exp: NOW / 1000 + 3600,
  name: 'Ада Лавлейс',
  email: 'someone@example.com',
};

describe('subOfCredential', () => {
  it('reads the Google account and nothing else, whatever else the token carries', () => {
    assert.equal(subOfCredential(tokenOf(CLAIMS), NOW), CLAIMS.sub);
  });

  it('refuses a token for another client or issuer', () => {
    assert.throws(() =>
      subOfCredential(tokenOf({ ...CLAIMS, aud: 'other' }), NOW),
    );
    assert.throws(() =>
      subOfCredential(tokenOf({ ...CLAIMS, iss: 'evil.com' }), NOW),
    );
  });

  it('refuses an expired token and one that is no token', () => {
    assert.throws(() =>
      subOfCredential(tokenOf({ ...CLAIMS, exp: NOW / 1000 }), NOW),
    );
    assert.throws(() => subOfCredential('nonsense', NOW));
  });
});
