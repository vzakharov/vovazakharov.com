import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { REFUSAL } from '@/cube/shared/backend-protocol';

import {
  fakeGoogle,
  GOOD_TOKEN as token,
} from '@/cube-backend/shared/google/index.test-only';
import { opened } from '@/cube-backend/shared/session';

import { keyOf, NOW, SECRET, worker } from './answer.test-kit';

/** The account with key 1, then 2, then 3, the first two retired, key 1's player being the rescued. */
async function startedOver() {
  const { publicId } = await worker().signIn(keyOf(1));
  const server = worker({ rescued: publicId });
  const reasonOf = async (key: string) => {
    const answer = await server.call('/session', { token, key });
    return answer.status === 403
      ? REFUSAL.parse(await answer.json()).reason
      : null;
  };
  await server.signIn(keyOf(1));
  await server.call('/forget', { token });
  await server.signIn(keyOf(2));
  await server.call('/forget', { token });
  await server.signIn(keyOf(3));
  return { ...server, publicId, reasonOf };
}

describe('the one retired key that opens again', () => {
  fakeGoogle();

  it('gives the player back, once for good', async () => {
    const { signIn, publicId, pardoned, reasonOf } = await startedOver();
    const back = await signIn(keyOf(1));
    assert.equal(back.publicId, publicId);
    const bearer = await opened(SECRET, back.session, NOW);
    assert.deepEqual(pardoned, [bearer?.mark]);
    assert.equal((await signIn(keyOf(1))).publicId, publicId);
    assert.equal(pardoned.length, 1);
    assert.equal(await reasonOf(keyOf(3)), 'retired');
  });

  it('is no other of the account’s', async () => {
    const { pardoned, reasonOf } = await startedOver();
    assert.equal(await reasonOf(keyOf(2)), 'retired');
    assert.equal(await reasonOf(keyOf(3)), null);
    assert.deepEqual(pardoned, []);
  });

  it('is refused where nobody is to be rescued', async () => {
    const { call, signIn } = worker();
    await signIn(keyOf(1));
    await call('/forget', { token });
    assert.equal(
      (await call('/session', { token, key: keyOf(1) })).status,
      403,
    );
  });
});
