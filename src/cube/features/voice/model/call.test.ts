import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { callFor, calling, counted } from './call';
import { CALLS } from './calls';
import { HUMAN_TO } from './voice';

const RATE = 8000;
const SEEDS = Array.from({ length: 300 }, (_, seed) => seed * 7919 + 13);

/** The longest call a phone stands there for, once its last ring is answered. */
const LONGEST = 17;

const textOf = (n: number, seed: number) =>
  callFor(n, seed)
    .lines.map(({ text }) => text)
    .join(' ');

describe('counted', () => {
  it('says a number in words', () => {
    assert.deepEqual(
      [0, 7, 10, 19, 20, 42, 99].map((count) => counted(count)),
      [
        'zero',
        'seven',
        'ten',
        'nineteen',
        'twenty',
        'forty two',
        'ninety nine',
      ],
    );
  });
});

describe('callFor', () => {
  it('has the same call for whoever answers the same ring', () => {
    assert.deepEqual(callFor(9, 77), callFor(9, 77));
  });

  it('seldom says the same twice', () => {
    const said = new Set(SEEDS.map((seed) => textOf(12, seed)));
    assert.ok(said.size > 0.8 * SEEDS.length, String(said.size));
  });

  it('fills every slot of the catalogue', () => {
    for (const seed of SEEDS) assert.doesNotMatch(textOf(3, seed), /[{}]/);
  });

  it('is over before the phone is gone', () => {
    for (const n of [1, 30, 66]) {
      for (const seed of SEEDS) {
        const { samples, rate } = calling(callFor(n, seed), RATE);
        assert.ok(samples.length / rate < LONGEST, textOf(n, seed));
      }
    }
  });

  it('still brings English and human throats to the floors that have neither', () => {
    const deep = SEEDS.map((seed) => callFor(HUMAN_TO + 10, seed));
    const throats = deep.filter(({ voice }) => voice.source === 'throat');
    assert.ok(throats.length > deep.length / 2);
    assert.ok(
      deep.some(({ lines }) =>
        CALLS.some((list) => list.lines.includes(lines[0].text)),
      ),
    );
  });

  it('gives the lines of a child, a woman and a man to throats of their size', () => {
    for (const seed of SEEDS) {
      const { lines, voice } = callFor(1, seed);
      const list = CALLS.find((each) => each.lines.includes(lines[0].text));
      if (list?.who === 'child') assert.ok(voice.hertz >= 265);
      if (list?.who === 'man') assert.ok(voice.hertz <= 135);
    }
  });
});

describe('calling', () => {
  it('is made in pieces, and is the same sound whatever their size', () => {
    const call = callFor(2, 5);
    const whole = calling(call, RATE);
    assert.equal(whole.render(Infinity), true);
    const pieced = calling(call, RATE);
    let pieces = 0;
    while (!pieced.render(512)) pieces += 1;
    assert.ok(pieces > 10);
    assert.deepEqual(pieced.samples, whole.samples);
  });

  it('is within range, and heard to its last line', () => {
    const seed = SEEDS.find((each) => callFor(1, each).lines.length > 2) ?? 0;
    const { samples, render } = calling(callFor(1, seed), RATE);
    render(Infinity);
    assert.ok(samples.every((sample) => Math.abs(sample) <= 1));
    const last = samples.slice(-RATE);
    assert.ok(last.some((sample) => Math.abs(sample) > 0.3));
  });
});
