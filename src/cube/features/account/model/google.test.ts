import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  GOOGLE_CLIENT_ID,
  SIGNED_IN_PATH,
} from '@/cube/shared/backend-protocol';

import { codeOf, DRIVE_SCOPE, googleUrl } from './google';

const STATE = 'the-state';

/** What Google's window comes back with, `fields` over a grant. */
const answerOf = (fields: Record<string, string>): string =>
  `?${new URLSearchParams({
    state: STATE,
    code: '4/the-code',
    scope: DRIVE_SCOPE,
    ...fields,
  })}`;

/** Google's refusal of this sign-in, for `error`. */
const refused = (error: string): string =>
  `?${new URLSearchParams({ state: STATE, error })}`;

describe('codeOf', () => {
  it('reads the code off a grant, in the query or after the #', () => {
    const answer = answerOf({});
    assert.equal(codeOf(answer, STATE), '4/the-code');
    assert.equal(codeOf(answer.replace('?', '#'), STATE), '4/the-code');
  });

  it('ignores an answer to another sign-in', () => {
    assert.equal(codeOf(answerOf({ state: 'other' }), STATE), null);
    assert.equal(codeOf('', STATE), null);
  });

  it('says so when the player cancels, and passes on any other refusal', () => {
    assert.throws(() => codeOf(refused('access_denied'), STATE), {
      message: 'Google sign-in was cancelled',
    });
    assert.throws(() => codeOf(refused('server_error'), STATE), {
      message: 'Google answered server_error',
    });
  });
});

describe('googleUrl', () => {
  it('asks for the Drive folder alone, back to this host, for good', async () => {
    // The verifier and its challenge of RFC 7636, Appendix B.
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const url = new URL(
      await googleUrl(STATE, verifier, 'https://preview.vovazakharov.com'),
    );
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: `https://preview.vovazakharov.com${SIGNED_IN_PATH}`,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      scope: DRIVE_SCOPE,
      state: STATE,
    });
  });
});
