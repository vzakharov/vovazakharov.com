import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { REFUSAL, SESSION } from '@/cube/shared/server-protocol';

import { base64url } from '@/cube-server/shared/crypto';
import { googleKeys } from '@/cube-server/shared/google';
import {
  fakeGoogle,
  GOOD_CLAIMS,
  NOW,
} from '@/cube-server/shared/google/index.test-only';
import type { AskAccount } from '@/cube-server/entities/account';
import {
  type AccountRecord,
  ANSWER,
  answered,
  EMPTY_RECORD,
} from '@/cube-server/entities/account/index.test-only';

import { answer } from './answer';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const SITE = 'https://vovazakharov.com';

const keyOf = (fill: number): string =>
  base64url(new Uint8Array(32).fill(fill));

describe('answer', async () => {
  const google = await fakeGoogle();
  const keys = googleKeys();
  const idToken = await google.token(GOOD_CLAIMS);

  /**
   * A Worker over accounts kept in a map, answering through JSON as the
   * Durable Objects do, and a way to call it from `origin`.
   */
  function worker() {
    const records = new Map<string, AccountRecord>();
    const ask: AskAccount = async (acct, op) => {
      const after = answered(records.get(acct) ?? EMPTY_RECORD, op);
      records.set(acct, after.record);
      return ANSWER.parse(await Response.json(after.answer).json());
    };
    const call = async (
      path: string,
      body: unknown,
      { method = 'POST', origin = SITE } = {},
    ): Promise<Response> =>
      answer(
        new Request(`https://cube-server.test${path}`, {
          method,
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: method === 'POST' ? JSON.stringify(body) : null,
        }),
        { secret: SECRET, keys, ask, now: NOW },
      );
    const session = async (key: string) =>
      SESSION.parse(await (await call('/session', { idToken, key })).json());
    return { records, call, session };
  }

  it('gives the same public ID for the same Google account and key', async () => {
    const { session } = worker();
    const first = await session(keyOf(1));
    const again = await session(keyOf(1));
    assert.equal(first.publicId, again.publicId);
  });

  it('refuses a second key for the same Google account', async () => {
    const { call, session } = worker();
    await session(keyOf(1));
    const response = await call('/session', { idToken, key: keyOf(2) });
    assert.equal(response.status, 403);
    assert.deepEqual(REFUSAL.parse(await response.json()), { reason: 'other' });
  });

  it('forgets: the old key is refused, a new one gives a new public ID', async () => {
    const { call, session } = worker();
    const before = await session(keyOf(1));
    assert.equal((await call('/forget', { idToken })).status, 204);
    const old = await call('/session', { idToken, key: keyOf(1) });
    assert.deepEqual(REFUSAL.parse(await old.json()), { reason: 'retired' });
    assert.notEqual((await session(keyOf(2))).publicId, before.publicId);
  });

  it('keeps no Google account ID, only keyed hashes of it', async () => {
    const { records, session } = worker();
    await session(keyOf(1));
    assert.ok(!JSON.stringify([...records]).includes(GOOD_CLAIMS.sub));
  });

  it('answers 401 to a token Google did not sign', async () => {
    const { call } = worker();
    const forged = await google.forged(GOOD_CLAIMS);
    const response = await call('/session', { idToken: forged, key: keyOf(1) });
    assert.equal(response.status, 401);
  });

  it('answers 400 to a malformed body, and 404 off its routes', async () => {
    const { call } = worker();
    assert.equal(
      (await call('/session', { idToken, key: 'short' })).status,
      400,
    );
    assert.equal((await call('/elsewhere', {})).status, 404);
  });

  it('lets the site read its answers, and no other page', async () => {
    const { call } = worker();
    const allowed = 'Access-Control-Allow-Origin';
    const response = await call('/session', { idToken, key: keyOf(1) });
    assert.equal(response.headers.get(allowed), SITE);
    const preflight = await call('/session', null, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get(allowed), SITE);
    const stranger = await call('/session', null, {
      method: 'OPTIONS',
      origin: 'https://evil.example',
    });
    assert.equal(stranger.headers.get(allowed), null);
  });
});
