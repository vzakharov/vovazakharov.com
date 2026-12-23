import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migratedDb } from '@/cube-backend/shared/sql/index.test-only';
import { ledgerIn } from '@/cube-backend/entities/ledger';

import { idOf } from './world.test-kit';

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 11, 1);

describe('the most gifts there are', () => {
  it('is 15 in any 30 days, the next once the oldest is 30 days gone', () => {
    const { giftFor } = ledgerIn(
      migratedDb(new URL('migrations/', import.meta.url)),
    );
    // Every other day at first, so that days are counted apart from gifts.
    for (let gifts = 0; gifts < 14; gifts += 1) {
      const now = START + 2 * gifts * DAY;
      assert.deepEqual(giftFor(idOf(1), now), { cubles: 100, from: null });
      assert.deepEqual(giftFor(idOf(1), now), { cubles: 0, from: null });
    }
    const from = START + 30 * DAY;
    const last = START + 28 * DAY;
    assert.deepEqual(giftFor(idOf(1), last), { cubles: 100, from });
    assert.deepEqual(giftFor(idOf(1), last + DAY), { cubles: 0, from });
    assert.deepEqual(giftFor(idOf(2), last + DAY), { cubles: 100, from: null });
    assert.deepEqual(giftFor(idOf(1), from), {
      cubles: 100,
      from: START + 32 * DAY,
    });
  });
});
