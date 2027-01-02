import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hearWorldClock, worldNow } from './world-clock';

describe('the clock all players share', () => {
  it('is put right by half the time its word took, and only where it cannot be right', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    const asked = Date.now();
    t.mock.timers.tick(100);
    hearWorldClock(5_000_000, asked);
    assert.equal(worldNow(), 5_000_050);

    const askedAgain = Date.now();
    t.mock.timers.tick(200);
    hearWorldClock(5_000_150, askedAgain);
    assert.equal(worldNow(), 5_000_250);
  });
});
