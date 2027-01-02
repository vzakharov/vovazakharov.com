import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Stepped } from '@/arcade/shared/steps';

import { inTurns } from './in-turns';

/** Work of so many steps, each as long as half a frame. */
function* toil(steps: number): Stepped<string> {
  for (let step = 0; step < steps; step += 1) {
    const until = performance.now() + 8;
    while (performance.now() < until);
    yield;
  }
  return 'done';
}

function* failing(): Stepped<string> {
  yield* toil(2);
  throw new Error('out of rooms');
}

describe('work done in turns', () => {
  it('comes to what it does in one go, whatever else the page has to do coming between', async () => {
    let others = 0;
    const other = setInterval(() => {
      others += 1;
    }, 1);
    assert.equal(await inTurns(toil(10)), 'done');
    clearInterval(other);
    assert.ok(others >= 5, `${String(others)} turns of others`);
  });

  it('fails as the work does', async () => {
    await assert.rejects(inTurns(failing()), /out of rooms/);
  });
});
