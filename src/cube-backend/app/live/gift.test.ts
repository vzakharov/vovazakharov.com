import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migratedDb } from '@/cube-backend/shared/sql/index.test-only';
import { ledgerIn } from '@/cube-backend/entities/ledger';

import { idOf } from './world.test-kit';

const DAY = 24 * 60 * 60 * 1000;
const DAILY = { cubles: 100, isFirst: false };
const START = Date.UTC(2026, 11, 1);

describe('the most gifts there are', () => {
  it('is 15 in any 30 days, the next once the oldest is 30 days gone', () => {
    const { giftFor, pocketOf, write } = ledgerIn(
      migratedDb(new URL('migrations/', import.meta.url)),
    );
    // Neither is new here, which is worth more.
    for (const player of [idOf(1), idOf(2)]) write(pocketOf(player), player);
    // Every other day at first, so that days are counted apart from gifts.
    for (let gifts = 0; gifts < 14; gifts += 1) {
      const now = START + 2 * gifts * DAY;
      assert.deepEqual(giftFor(idOf(1), now), { gift: DAILY, from: null });
      assert.deepEqual(giftFor(idOf(1), now), { gift: null, from: null });
    }
    const from = START + 30 * DAY;
    const last = START + 28 * DAY;
    assert.deepEqual(giftFor(idOf(1), last), { gift: DAILY, from });
    assert.deepEqual(giftFor(idOf(1), last + DAY), { gift: null, from });
    assert.deepEqual(giftFor(idOf(2), last + DAY), { gift: DAILY, from: null });
    assert.deepEqual(giftFor(idOf(1), from), {
      gift: DAILY,
      from: START + 32 * DAY,
    });
  });
});
