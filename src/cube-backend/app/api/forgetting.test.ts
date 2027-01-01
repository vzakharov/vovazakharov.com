import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FORGET_PATH,
  refusalSchema,
  SESSION_PATH,
} from '@/cube/shared/backend-protocol';

import {
  fakeGoogle,
  GOOD_TOKEN as token,
} from '@/cube-backend/shared/google/index.test-only';
import { opened, sealed } from '@/cube-backend/shared/session';

import { keyOf, NOW, SECRET, worker } from './answer.test-kit';

/** The mark of the key that `session` was opened with. */
const markIn = async (session: string) =>
  (await opened(SECRET, session, NOW))?.mark;

describe('POST /forget', () => {
  fakeGoogle();

  it('refuses the old key from then on, a new one giving a new public ID', async () => {
    const { call, signIn } = worker();
    const { publicId, session } = await signIn(keyOf(1));
    assert.equal((await call(FORGET_PATH, { token, session })).status, 200);
    const old = await call(SESSION_PATH, { token, key: keyOf(1) });
    assert.deepEqual(refusalSchema.parse(await old.json()), {
      reason: 'retired',
    });
    assert.notEqual((await signIn(keyOf(2))).publicId, publicId);
  });

  it('has the world forget the session’s player, and end that key’s sessions', async () => {
    const { call, signIn, forgotten } = worker();
    const { publicId, session } = await signIn(keyOf(1));
    const mark = await markIn(session);
    await call(FORGET_PATH, { token, session });
    assert.deepEqual(forgotten, [{ marks: [mark], account: publicId }]);
    const next = await signIn(keyOf(2));
    assert.notEqual(await markIn(next.session), mark);
  });

  it('retires the key with no session, whose player nobody can name', async () => {
    const { call, signIn, forgotten } = worker();
    const { session } = await signIn(keyOf(1));
    const mark = await markIn(session);
    assert.equal((await call(FORGET_PATH, { token })).status, 200);
    assert.deepEqual(forgotten, [{ marks: [mark], account: null }]);
    const old = await call(SESSION_PATH, { token, key: keyOf(1) });
    assert.equal(old.status, 403);
  });

  it('deletes the old player alone where the account was begun anew', async () => {
    const { call, signIn, forgotten } = worker();
    const { publicId, session } = await signIn(keyOf(1));
    const first = await call(FORGET_PATH, { token, session });
    assert.deepEqual(await first.json(), { isBegunAnew: false });
    const fresh = await signIn(keyOf(2));
    const again = await call(FORGET_PATH, { token, session });
    assert.deepEqual(await again.json(), { isBegunAnew: true });
    assert.deepEqual(forgotten.at(-1), {
      marks: [await markIn(session)],
      account: publicId,
    });
    assert.equal((await signIn(keyOf(2))).publicId, fresh.publicId);
  });

  it('deletes nothing for a session of another Google account', async () => {
    const { call, records, signIn, forgotten } = worker();
    await signIn(keyOf(1));
    const held = structuredClone([...records]);
    const theirs = { publicId: keyOf(8), mark: keyOf(9) };
    const session = await sealed(SECRET, theirs, NOW);
    const response = await call(FORGET_PATH, { token, session });
    assert.equal(response.status, 403);
    assert.deepEqual(refusalSchema.parse(await response.json()), {
      reason: 'other',
    });
    assert.deepEqual([...records], held);
    assert.deepEqual(forgotten, []);
  });

  it('deletes nothing for what is no session', async () => {
    const { call, signIn, forgotten } = worker();
    const first = await signIn(keyOf(1));
    const response = await call(FORGET_PATH, { token, session: 'made.up' });
    assert.equal(response.status, 401);
    assert.deepEqual(forgotten, []);
    assert.equal((await signIn(keyOf(1))).publicId, first.publicId);
  });

  it('forgets on the next try where the world was out of reach', async () => {
    const { call, signIn, forgotten, away } = worker();
    const { publicId, session } = await signIn(keyOf(1));
    away.times = 1;
    assert.equal((await call(FORGET_PATH, { token, session })).status, 500);
    assert.equal((await call(FORGET_PATH, { token, session })).status, 200);
    assert.deepEqual(
      forgotten.map(({ marks, account }) => [marks.length, account]),
      [[1, publicId]],
    );
  });
});
