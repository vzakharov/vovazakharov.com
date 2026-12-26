import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { measured } from './measures';

const RATE = 8000;
const tone = (hertz: number, loud: number): Float32Array =>
  Float32Array.from(
    { length: RATE * 4 },
    (_, n) => loud * Math.sin((2 * Math.PI * hertz * n) / RATE),
  );

describe('measured', () => {
  it('tells a tone by its level and its pitch', () => {
    const { peakLevel, rms, bias, silence, brightness } = measured(
      tone(500, 0.5),
      RATE,
    );
    assert.ok(Math.abs(peakLevel + 6.02) < 0.1);
    assert.ok(Math.abs(rms + 9.03) < 0.1);
    assert.ok(Math.abs(bias) < 1e-3);
    assert.equal(silence, 0);
    assert.ok(Math.abs(brightness - 500) < 10);
  });
});
