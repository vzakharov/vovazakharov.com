import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { slowing } from './slowing';
import { HEARD_AT } from './spectrum';

const toneAt = (rate: number, hertz: number, seconds: number) =>
  Float32Array.from({ length: rate * seconds }, (_, i) =>
    Math.sin((2 * Math.PI * hertz * i) / rate),
  );

const strongest = (samples: Float32Array) =>
  Math.max(...samples.subarray(200, -200));

describe('slowing', () => {
  for (const rate of [8000, 16_000, 24_000, 44_100, 48_000]) {
    it(`speech recorded at ${String(rate)} keeps its pitch and its loudness`, () => {
      const heard = slowing(rate)(toneAt(rate, 1000, 0.5));
      const meant = toneAt(HEARD_AT, 1000, 0.5);
      assert.ok(Math.abs(heard.length - meant.length) < 40);
      for (let i = 100; i < heard.length - 100; i += 1) {
        assert.ok(Math.abs((heard[i] ?? 0) - (meant[i] ?? 0)) < 0.02);
      }
    });
  }

  it('what is too high to be heard is gone, not folded down', () => {
    assert.ok(strongest(slowing(48_000)(toneAt(48_000, 11_000, 0.2))) < 0.02);
  });

  it('a sound in pieces is the sound', () => {
    const tone = toneAt(44_100, 440, 0.2);
    const whole = slowing(44_100)(tone);
    const slow = slowing(44_100);
    const pieces: number[] = [];
    for (let from = 0; from < tone.length; from += 128) {
      pieces.push(...slow(tone.subarray(from, from + 128)));
    }
    assert.deepEqual(pieces, [...whole]);
  });
});
