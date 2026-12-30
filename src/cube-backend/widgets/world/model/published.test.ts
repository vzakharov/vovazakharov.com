import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FIRST_GIFT } from '@/cube/shared/backend-protocol';

import { idOf, mannequinOn, standing, within } from './world.test-kit';

describe('what anybody may read of the world', () => {
  it('is a player’s ID, cubles and matchboxes, and nothing else of theirs', async () => {
    const { signedIn, being, entries } = standing();
    const anna = idOf(1);
    const { room } = await mannequinOn(3);
    const page = await signedIn(anna);
    await page.stand(room);
    being(({ kill }) => {
      kill(anna, { pose: within(room), by: within(room), at: 0 });
    });
    page.close();
    assert.equal(page.news('death').length, 1);
    assert.deepEqual(entries(), [
      {
        about: 'player',
        player: anna,
        balance: FIRST_GIFT,
        matchboxes: [],
        seq: 1,
      },
    ]);
  });
});
