import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runAt, spentAfter } from './spent';

describe('spentAfter', () => {
  const first = { paid: 49, had: 200, has: 151 };

  it('shows a fall: what was paid, what there was and what is left', () => {
    assert.deepEqual(spentAfter(null, 200, 151), first);
  });

  it('shows nothing for the same balance, or for one that only grew', () => {
    assert.equal(spentAfter(null, 200, 200), null);
    assert.equal(spentAfter(null, 200, 300), null);
  });

  it('shows nothing where either balance is nobody’s', () => {
    assert.equal(spentAfter(null, null, 151), null);
    assert.equal(spentAfter(first, 151, null), null);
  });

  it('adds up what is paid while a payment is still shown', () => {
    assert.deepEqual(spentAfter(first, 151, 150), {
      paid: 50,
      had: 200,
      has: 150,
    });
  });

  it('keeps what was paid, over the new balance, where cubles come in meanwhile', () => {
    assert.deepEqual(spentAfter(first, 151, 251), {
      paid: 49,
      had: 200,
      has: 251,
    });
  });
});

describe('runAt', () => {
  const run = { had: 200, has: 151 };

  it('stands on the old balance first, and ends on the new one for good', () => {
    assert.equal(runAt(run, 0), 200);
    assert.equal(runAt(run, 300), 200);
    assert.equal(runAt(run, 1000), 151);
    assert.equal(runAt(run, 60_000), 151);
  });

  it('runs down by whole cubles, never back up', () => {
    const shown = Array.from({ length: 80 }, (_, frame) =>
      runAt(run, frame * 16),
    );
    assert.ok(shown.every((sum) => Number.isInteger(sum)));
    assert.deepEqual(
      shown,
      shown.toSorted((a, b) => b - a),
    );
    assert.ok(new Set(shown).size > 20);
  });
});
