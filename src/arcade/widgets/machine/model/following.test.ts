import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { followed } from './following';

/** Ticks between two frames, and between two words of a play. */
const FRAME = 0.5;
const WORD = 6;

/** Ticks a word is on its way. */
const LATE = 2;

/** Where a watcher who comes at tick `from` is after each frame of the next `lasts` ticks of a play that ends at `end`. */
function watching(from: number, lasts: number, end = Infinity): number[] {
  const seen: number[] = [];
  let at = 0;
  for (let now = from; now < from + lasts; now += FRAME) {
    const told = Math.floor((now - LATE) / WORD) * WORD;
    at = followed(at, Math.max(0, now - LATE >= end ? end : told), FRAME);
    seen.push(at);
  }
  return seen;
}

const stepsOf = (seen: readonly number[]): number[] =>
  seen.slice(1).map((at, nth) => at - (seen[nth] ?? 0));

describe('followed', () => {
  it('comes to go at the pace of the play, and never waits for word of it', () => {
    const steps = stepsOf(watching(0, 900)).slice(200);
    assert.ok(
      steps.every((step) => step > 0.75 * FRAME && step < 1.25 * FRAME),
    );
    const gone = steps.reduce((sum, step) => sum + step, 0);
    assert.ok(Math.abs(gone / (steps.length * FRAME) - 1) < 0.02);
  });

  it('is with the play at once where it comes late', () => {
    const [first = 0] = watching(5000, 1);
    assert.ok(first > 4950 && first < 5000);
  });

  it('sees a play to its end and stays there', () => {
    const seen = watching(0, 400, 303);
    assert.equal(seen.at(-1), 303);
    assert.ok(stepsOf(seen).every((step) => step >= 0));
  });
});
