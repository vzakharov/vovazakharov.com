import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

import { DRIVE_SCOPE, driveTokenOf, googleUrl, SIGNED_IN_PATH } from './google';

const STATE = 'the-state';

/** The fragment Google's window comes back with, `fields` over a grant. */
const hashOf = (fields: Record<string, string>): string =>
  `#${new URLSearchParams({
    state: STATE,
    access_token: 'drive-token',
    token_type: 'Bearer',
    expires_in: '3599',
    scope: DRIVE_SCOPE,
    ...fields,
  })}`;

/** Google's refusal of this sign-in, for `error`. */
const refused = (error: string): string =>
  `#${new URLSearchParams({ state: STATE, error })}`;

describe('driveTokenOf', () => {
  it('reads the Drive token off a grant', () => {
    assert.equal(driveTokenOf(hashOf({}), STATE), 'drive-token');
  });

  it('ignores an answer to another sign-in', () => {
    assert.equal(driveTokenOf(hashOf({ state: 'other' }), STATE), null);
    assert.equal(driveTokenOf('', STATE), null);
  });

  it('says so when the player cancels, and passes on any other refusal', () => {
    assert.throws(() => driveTokenOf(refused('access_denied'), STATE), {
      message: 'Google sign-in was cancelled',
    });
    assert.throws(() => driveTokenOf(refused('server_error'), STATE), {
      message: 'Google answered server_error',
    });
  });

  it('refuses a grant without the Drive folder', () => {
    assert.throws(() => driveTokenOf(hashOf({ scope: 'openid' }), STATE), {
      message: 'The cube needs its folder in your Google Drive',
    });
  });
});

describe('googleUrl', () => {
  it('asks for the Drive folder alone, back to this host', () => {
    const url = new URL(googleUrl(STATE, 'https://preview.vovazakharov.com'));
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: `https://preview.vovazakharov.com${SIGNED_IN_PATH}`,
      response_type: 'token',
      scope: DRIVE_SCOPE,
      state: STATE,
    });
  });
});
