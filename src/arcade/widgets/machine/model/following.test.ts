import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { followed } from './following';

/** Ticks between two frames, and between two words of a play. */
const FRAME = 0.5;
const WORD = 6;

/** Where a watcher is after each frame of `lasts` ticks of a play that ends at `end`, each word `late` ticks on its way. */
function watching(
  { from = 0, end = Infinity }: { from?: number; end?: number },
  lasts: number,
  late = 2,
): number[] {
  const seen: number[] = [];
  let at = 0;
  for (let now = from; now < from + lasts; now += FRAME) {
    const told = Math.floor(Math.min(end, now - late) / WORD) * WORD;
    at = followed(at, Math.max(0, now - late >= end ? end : told), FRAME);
    seen.push(at);
  }
  return seen;
}

const stepsOf = (seen: readonly number[]): number[] =>
  seen.slice(1).map((at, nth) => at - (seen[nth] ?? 0));

describe('followed', () => {
  it('comes to go at the pace of the play, and never waits for word of it', () => {
    const steps = stepsOf(watching({}, 900)).slice(200);
    assert.ok(
      steps.every((step) => step > 0.75 * FRAME && step < 1.25 * FRAME),
    );
    const gone = steps.reduce((sum, step) => sum + step, 0);
    assert.ok(Math.abs(gone / (steps.length * FRAME) - 1) < 0.02);
  });

  it('is with the play at once where it comes late', () => {
    const [first = 0] = watching({ from: 5000 }, 1);
    assert.ok(first > 4950 && first < 5000);
  });

  it('sees a play to its end and stays there', () => {
    const seen = watching({ from: 0, end: 303 }, 400);
    assert.equal(seen.at(-1), 303);
    assert.ok(stepsOf(seen).every((step) => step >= 0));
  });
});
