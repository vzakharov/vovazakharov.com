import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { measured } from './measures';
import { wavOf } from './wav';

const RATE = 8000;
const tone = (hertz: number, loud: number): Float32Array =>
  Float32Array.from(
    { length: RATE * 4 },
    (_, n) => loud * Math.sin((2 * Math.PI * hertz * n) / RATE),
  );

describe('wavOf', () => {
  it('writes a header that says how long it is, and sixteen bits a sample', () => {
    const wav = wavOf(Float32Array.of(0, 1, -1, 0.5), RATE);
    assert.equal(wav.length, 44 + 8);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert.equal(wav.readUInt32LE(24), RATE);
    assert.equal(wav.readUInt32LE(40), 8);
    assert.ok(wav.readInt16LE(46) > 32_000 && wav.readInt16LE(48) < -32_000);
  });
});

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
