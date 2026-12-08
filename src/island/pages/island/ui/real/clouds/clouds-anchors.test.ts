import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R } from '@/island/shared/globe';

import { ANCHOR_FLOATS, DECK_TURN, packAnchors } from './clouds-anchors';
import { ANCHORED, WIND } from './clouds-numbers';

/** A date's clock, seconds: what the live page feeds the layer. */
const DATE = 1_796_700_000;
const eye = [R + 1000, 250_000, -40_000] as const;
const DRIFTED = 4 * ANCHORED.length;

const packed = (seconds: number) => {
  const block = new Float32Array(ANCHOR_FLOATS);
  packAnchors(block, { eye, seconds });
  return block;
};
const driftedAt = (seconds: number) => [
  ...packed(seconds).subarray(DRIFTED, DRIFTED + 3),
];
const span = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((value, at) => value - (b[at] ?? 0)));

describe('packAnchors', () => {
  it('leaves the deck unturned at the clock’s start', () => {
    const block = packed(0);
    assert.deepEqual(driftedAt(0), [...new Float32Array(eye)]);
    assert.deepEqual([...block.subarray(DRIFTED + 4, DRIFTED + 6)], [1, 0]);
  });

  it('flags the anchors the wind carries', () => {
    const block = packed(0);
    assert.deepEqual(
      ANCHORED.map((_, at) => block[4 * at + 3]),
      [1, 1, 1, 0],
    );
  });

  it('comes round after a whole turn', () => {
    assert.deepEqual(packed(DECK_TURN), packed(0));
  });

  it('keeps the eye on its own circle at a date’s clock', () => {
    const [x = 0, y, z = 0] = driftedAt(DATE);
    assert.equal(y, eye[1]);
    assert.ok(Math.abs(Math.hypot(x, z) - Math.hypot(eye[0], eye[2])) < 1);
  });

  it('drifts at the wind’s speed at a date’s clock', () => {
    const moved = span(driftedAt(DATE + 100), driftedAt(DATE));
    const expected =
      (100 * Math.hypot(...WIND) * Math.hypot(eye[0], eye[2])) / R;
    assert.ok(Math.abs(moved - expected) < 2, `${String(moved)} m`);
  });
});
