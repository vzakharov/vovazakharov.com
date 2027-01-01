import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

import {
  fakeGoogle,
  GOOD_CODE,
  GOOD_REFRESH,
  GOOD_TOKEN,
  GOOGLE_SECRET,
} from '@/cube-backend/shared/google/index.test-only';

import { answer } from './answer';
import { SECRET, SITE } from './answer.test-kit';

/** Fails the test: nothing about Google's tokens reaches the world or an account. */
const untouched = async (): Promise<never> => {
  await Promise.resolve();
  throw new Error('Reached past Google');
};

type Posting = { origin?: string; googleSecret?: string | null };

/** `POST /google` of `body` from `origin`: the answer, and all that was logged. */
async function posted(
  body: string,
  { origin = SITE, googleSecret = GOOGLE_SECRET }: Posting = {},
) {
  const { sink, lines } = recorder();
  const response = await answer(
    new Request('https://cube-backend.test/google', {
      method: 'POST',
      headers: { Origin: origin },
      body,
    }),
    {
      secret: SECRET,
      googleSecret,
      ask: untouched,
      ledger: untouched,
      drawn: untouched,
      tend: untouched,
      claimable: untouched,
      grant: untouched,
      shown: untouched,
      forget: untouched,
      reset: null,
      now: new Date(),
      log: logger(sink, { ray: 'r1' }),
    },
  );
  return { response, logged: JSON.stringify(lines) };
}

const GRANT = {
  access_token: GOOD_TOKEN,
  expires_in: 3599,
  scope: 'https://www.googleapis.com/auth/drive.appdata',
};

describe('POST /google', () => {
  fakeGoogle();

  it('answers a code with both tokens, for no cache to keep', async () => {
    const { response, logged } = await posted(JSON.stringify(GOOD_CODE));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), SITE);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), {
      ...GRANT,
      refresh_token: GOOD_REFRESH,
    });
    assert.equal(logged, '[]');
  });

  it('answers a refresh token with an access token', async () => {
    const { response, logged } = await posted(
      JSON.stringify({ refresh: GOOD_REFRESH }),
    );
    assert.deepEqual(await response.json(), GRANT);
    assert.equal(logged, '[]');
  });

  it('answers 401 to what Google honours no more, and logs none of it', async () => {
    const refused: Array<Record<string, string>> = [
      { refresh: 'withdrawn-refresh-token' },
      { ...GOOD_CODE, code: 'spent-code' },
      { ...GOOD_CODE, verifier: 'w'.repeat(43) },
    ];
    const answers = await Promise.all(
      refused.map(async (asked) => posted(JSON.stringify(asked))),
    );
    assert.deepEqual(
      answers.map(({ response }) => response.status),
      [401, 401, 401],
    );
    const logged = answers.map((each) => each.logged).join('');
    for (const value of refused.flatMap((asked) => Object.values(asked)))
      assert.ok(!logged.includes(value));
  });

  it('turns away a page that is not the cube’s', async () => {
    const { response } = await posted(JSON.stringify(GOOD_CODE), {
      origin: 'https://evil.example',
    });
    assert.equal(response.status, 403);
  });

  it('logs nothing of a body it cannot read', async () => {
    const { response, logged } = await posted(GOOD_REFRESH);
    assert.equal(response.status, 400);
    assert.match(logged, /Not JSON/);
    assert.ok(!logged.includes(GOOD_REFRESH.slice(0, 4)));
  });

  it('says so where the deploy put no secret, or Google knows another', async () => {
    const unset = await posted(JSON.stringify(GOOD_CODE), {
      googleSecret: null,
    });
    assert.equal(unset.response.status, 503);
    assert.match(await unset.response.text(), /GOOGLE_CLIENT_SECRET/);
    const wrong = await posted(JSON.stringify(GOOD_CODE), {
      googleSecret: 'another-secret',
    });
    assert.equal(wrong.response.status, 500);
    assert.match(wrong.logged, /invalid_client/);
    assert.ok(!wrong.logged.includes('another-secret'));
  });
});
