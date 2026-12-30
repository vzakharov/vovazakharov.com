import assert from 'node:assert/strict';
import { it } from 'node:test';

import { keeping } from '@/cube/shared/keeping';

import { heldNow } from './account';
import { begun, erased, ME, services } from './erasing.test-kit';

it('leaves the Drive of an account begun anew to its new player', async () => {
  await begun();
  const { google, forgetting } = services();
  forgetting.isBegunAnew = true;
  assert.deepEqual(await erased(), {
    at: 'erased',
    player: ME.id,
    isBegunAnew: true,
  });
  assert.deepEqual(google.changes, ['forget']);
  assert.equal(heldNow().identity, null);
  assert.deepEqual((await keeping.all(ME.id))?.seen, []);
});
