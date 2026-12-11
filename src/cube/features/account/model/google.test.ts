import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

import { DRIVE_SCOPE, googleUrl, passOf, SIGNED_IN_PATH } from './google';

const NOW = Date.UTC(2026, 11, 9);

const ASKED = { state: 'the-state', nonce: 'the-nonce' };

const STATE = pick(ASKED, 'state');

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
  ...pick(ASKED, 'nonce'),
};

/** The fragment Google's window comes back with, `fields` over a grant. */
const hashOf = (fields: Record<string, string>): string =>
  `#${new URLSearchParams({
    ...STATE,
    id_token: tokenOf(CLAIMS),
    access_token: 'drive-token',
    token_type: 'Bearer',
    expires_in: '3599',
    scope: `openid ${DRIVE_SCOPE}`,
    ...fields,
  })}`;

/** A grant whose ID token carries `claims` over the right ones. */
const withClaims = (claims: Record<string, unknown>): string =>
  hashOf({ id_token: tokenOf({ ...CLAIMS, ...claims }) });

/** Google's refusal of this sign-in, for `error`. */
const refused = (error: string): string =>
  `#${new URLSearchParams({ ...STATE, error })}`;

describe('passOf', () => {
  it('reads the ID token and the Drive token off a grant', () => {
    assert.deepEqual(passOf(hashOf({}), ASKED, NOW), {
      idToken: tokenOf(CLAIMS),
      drive: 'drive-token',
    });
  });

  it('ignores an answer to another sign-in', () => {
    assert.equal(passOf(hashOf({ state: 'other' }), ASKED, NOW), null);
    assert.equal(passOf('', ASKED, NOW), null);
  });

  it('says so when the player cancels, and passes on any other refusal', () => {
    assert.throws(() => passOf(refused('access_denied'), ASKED, NOW), {
      message: 'Google sign-in was cancelled',
    });
    assert.throws(() => passOf(refused('server_error'), ASKED, NOW), {
      message: 'Google answered server_error',
    });
  });

  it('refuses a grant without the Drive folder', () => {
    assert.throws(() => passOf(hashOf({ scope: 'openid' }), ASKED, NOW), {
      message: 'The cube needs its folder in your Google Drive',
    });
  });

  it('refuses a token for another sign-in, client or issuer', () => {
    assert.throws(() => passOf(withClaims({ nonce: 'other' }), ASKED, NOW), {
      message: 'Google’s answer is for another sign-in',
    });
    assert.throws(() => passOf(withClaims({ aud: 'other' }), ASKED, NOW));
    assert.throws(() => passOf(withClaims({ iss: 'evil.com' }), ASKED, NOW));
  });

  it('refuses an expired token and one that is no token', () => {
    assert.throws(() => passOf(withClaims({ exp: NOW / 1000 }), ASKED, NOW), {
      message: 'The Google sign-in expired',
    });
    assert.throws(() => passOf(hashOf({ id_token: 'nonsense' }), ASKED, NOW));
  });
});

describe('googleUrl', () => {
  it('asks for the account and the Drive folder, back to this host', () => {
    const url = new URL(googleUrl(ASKED, 'https://preview.vovazakharov.com'));
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: `https://preview.vovazakharov.com${SIGNED_IN_PATH}`,
      response_type: 'id_token token',
      scope: `openid ${DRIVE_SCOPE}`,
      ...ASKED,
    });
  });
});
