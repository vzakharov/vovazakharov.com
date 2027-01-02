import assert from 'node:assert/strict';
import { it } from 'node:test';

import { heldNow, logOut, onLeaving, playerNow } from './account';
import { ME } from './erasing.test-kit';

it('has all that waits for a sign-out done while the player is still there, and signs them out though some of it fails', async () => {
  const done: unknown[] = [];
  const reported: unknown[] = [];
  Object.defineProperty(globalThis, 'reportError', {
    value: (error: unknown) => reported.push(error),
  });
  onLeaving(async () => {
    await Promise.resolve();
    done.push([playerNow(), heldNow().step.at]);
  });
  const failure = new Error('out of reach');
  onLeaving(async () => {
    await Promise.resolve();
    throw failure;
  });
  await logOut();
  assert.deepEqual(done, [[ME.id, 'busy']]);
  assert.deepEqual(reported, [failure]);
  assert.equal(playerNow(), null);
});
