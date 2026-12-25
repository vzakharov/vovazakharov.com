import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bandpass, filterOf, resonator, type Tuned } from './filters';
import { noise } from './noise';
import { powerIn } from './spectrum';

const RATE = 16_000;

const through = (filter: Tuned, seed: number): Float32Array => {
  const random = noise(seed);
  return Float32Array.from({ length: RATE }, () => filter.run(random()));
};

describe('noise', () => {
  it('is the same for the same seed and stays within ±1', () => {
    const one = noise(7);
    const other = noise(7);
    for (let n = 0; n < 1000; n += 1) {
      const sample = one();
      assert.equal(sample, other());
      assert.ok(sample >= -1 && sample < 1);
    }
  });

  it('differs between seeds, zero included', () => {
    assert.notEqual(noise(1)(), noise(2)());
    assert.notEqual(noise(0)(), 0);
  });
});

describe('resonator', () => {
  it('rings where it is tuned', () => {
    const filter = resonator(RATE);
    filter.tune(1500, 80);
    const rung = through(filter, 3);
    const near = powerIn(rung, RATE, 1400, 1600);
    assert.ok(near > 10 * powerIn(rung, RATE, 3400, 3600));
    assert.ok(near > 10 * powerIn(rung, RATE, 400, 600));
  });

  it('passes a sample as it came when tuned out of reach', () => {
    const filter = resonator(RATE);
    filter.tune(9000, 100);
    assert.equal(filter.run(0.5), 0.5);
    assert.equal(filter.run(-0.25), -0.25);
  });
});

describe('bandpass', () => {
  it('keeps its band and loses the rest', () => {
    const filter = bandpass(RATE);
    filter.tune(5000, 1000);
    const hissed = through(filter, 5);
    assert.ok(
      powerIn(hissed, RATE, 4800, 5200) > 20 * powerIn(hissed, RATE, 800, 1200),
    );
  });
});

const heard = (pass: 'low' | 'band' | 'high', hz: number, q: number) => {
  const filter = filterOf(pass, RATE);
  const random = noise(5);
  return Float32Array.from({ length: RATE }, () => filter(random(), hz, q));
};
const lows = (samples: Float32Array) => powerIn(samples, RATE, 200, 600);
const highs = (samples: Float32Array) => powerIn(samples, RATE, 6000, 6400);

describe('filterOf', () => {
  it('lets through what its pass is of', () => {
    const [low, high] = [heard('low', 1500, 0.7), heard('high', 1500, 0.7)];
    assert.ok(lows(low) > 50 * highs(low));
    assert.ok(highs(high) > 50 * lows(high));
    const band = heard('band', 3000, 4);
    const kept = powerIn(band, RATE, 2800, 3200);
    assert.ok(kept > 20 * lows(band) && kept > 20 * highs(band));
  });

  it('follows where it is tuned from one sample to the next', () => {
    const filter = filterOf('low', RATE);
    const random = noise(5);
    const heardAt = (hz: number, q: number) =>
      Float32Array.from({ length: RATE }, () => filter(random(), hz, q));
    const dull = heardAt(500, 0.7);
    assert.ok(highs(heardAt(6500, 0.7)) > 50 * highs(dull));
    const flat = powerIn(heardAt(400, 0.7), RATE, 350, 450);
    assert.ok(powerIn(heardAt(400, 8), RATE, 350, 450) > 10 * flat);
  });
});
