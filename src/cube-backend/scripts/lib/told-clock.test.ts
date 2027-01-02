import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { SOCKET_LIMITS } from '@/cube/shared/backend-protocol';

import { toldClock } from './told-clock';

const { silence } = SOCKET_LIMITS;

/** What the clock reads as every case begins. */
const BEGINS = 5_000_000;

/** A clock at `rate`, and what has gone off by it of the timers `set`, each so many milliseconds long. */
function clockAt(t: TestContext, rate: number, set: readonly number[]) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const clock = toldClock();
  const tell = (world: number, next = rate): void => {
    clock.tell({ real: Date.now(), world, rate: next });
  };
  tell(BEGINS);
  const gone: number[] = [];
  const ids = set.map((ms) =>
    clock.setTimeout(() => {
      gone.push(ms);
    }, ms),
  );
  return { clock, tell, gone, ids };
}

describe('toldClock', () => {
  it('goes at the rate it is told, its timers with it', (t) => {
    const { clock, gone } = clockAt(t, 0.1, [500]);
    t.mock.timers.tick(4999);
    assert.deepEqual(gone, []);
    t.mock.timers.tick(1);
    assert.deepEqual(gone, [500]);
    assert.equal(clock.now(), BEGINS + 500);
  });

  it('has what falls due in a leap go off at once, and nobody be taken for silent', (t) => {
    const { tell, gone } = clockAt(t, 1, [5000, silence]);
    t.mock.timers.tick(1000);
    tell(BEGINS + 600_000);
    t.mock.timers.tick(1);
    assert.deepEqual(gone, [5000]);
    // What was left of the silence is left still.
    t.mock.timers.tick(silence - 1002);
    assert.deepEqual(gone, [5000]);
    t.mock.timers.tick(1);
    assert.deepEqual(gone, [5000, silence]);
  });

  it('has nothing go off while it stands, nor what was cleared', (t) => {
    const { clock, tell, gone, ids } = clockAt(t, 1, [500, 700]);
    tell(BEGINS, 0);
    t.mock.timers.tick(60_000);
    assert.deepEqual(gone, []);
    clock.clearTimeout(ids[0]);
    tell(BEGINS, 1);
    t.mock.timers.tick(700);
    assert.deepEqual(gone, [700]);
  });
});
