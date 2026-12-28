import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loudness, TEST_RATE } from '../../dsp/index.test-only';
import { footstep, plasticStep, stride } from '../../steps';
import { kill } from './kill';
import { matchbox, matchFound, strike } from './match';

describe('matchbox', () => {
  it('slides first and stops last, on the one match in it', () => {
    const box = matchbox(1, TEST_RATE);
    const between = (from: number, to: number) =>
      loudness(box.subarray(from * TEST_RATE, to * TEST_RATE));
    assert.ok(between(0.34, 0.36) > 2 * between(0.02, 0.08));
  });

  it('is longer than a match picked up', () => {
    assert.ok(
      matchbox(1, TEST_RATE).length > 1.5 * matchFound(1, TEST_RATE).length,
    );
  });
});

describe('strike', () => {
  it('is over at once when it fails, and burns on when it catches', () => {
    const failed = strike(false, 2, TEST_RATE);
    const caught = strike(true, 2, TEST_RATE);
    assert.ok(caught.length > 3 * failed.length);
    const late = (samples: Float32Array) =>
      loudness(samples.subarray(0.3 * TEST_RATE, 0.4 * TEST_RATE));
    assert.ok(late(caught) > 4 * late(failed));
  });
});

describe('kill', () => {
  it('stops dead: loud to within a hundredth of a second of its end', () => {
    const last = kill(2, TEST_RATE).subarray(
      -0.02 * TEST_RATE,
      -0.01 * TEST_RATE,
    );
    assert.ok(loudness(last) > 0.01, String(loudness(last)));
  });
});

describe('stride', () => {
  it('is a plain step at a walk and pushes off at a run', () => {
    assert.deepEqual(
      stride('tile', 0.4, 3, TEST_RATE),
      footstep('tile', 0.4, 3, TEST_RATE),
    );
    assert.ok(
      stride('tile', 1, 3, TEST_RATE).length >
        footstep('tile', 1, 3, TEST_RATE).length,
    );
  });

  it('sounds hollower under a mannequin, on whatever floor', () => {
    for (const footing of ['tile', 'carpet', 'wet'] as const) {
      assert.notDeepEqual(
        plasticStep(footing, 1, 3, TEST_RATE),
        footstep(footing, 1, 3, TEST_RATE),
      );
    }
  });
});
