import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GOOGLE_CLIENT_ID, identityOfCredential } from './identity';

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

describe('identityOfCredential', () => {
  it('reads the account id and name, the name decoded as UTF-8', () => {
    const { sub: id, name } = CLAIMS;
    assert.deepEqual(identityOfCredential(tokenOf(CLAIMS), NOW), { id, name });
  });

  it('keeps no email', () => {
    const identity = identityOfCredential(tokenOf(CLAIMS), NOW);
    assert.equal(Object.values(identity).includes(CLAIMS.email), false);
  });

  it('refuses a token for another client or issuer', () => {
    assert.throws(() =>
      identityOfCredential(tokenOf({ ...CLAIMS, aud: 'other' }), NOW),
    );
    assert.throws(() =>
      identityOfCredential(tokenOf({ ...CLAIMS, iss: 'evil.com' }), NOW),
    );
  });

  it('refuses an expired token and one that is no token', () => {
    assert.throws(() =>
      identityOfCredential(tokenOf({ ...CLAIMS, exp: NOW / 1000 }), NOW),
    );
    assert.throws(() => identityOfCredential('nonsense', NOW));
  });
});
