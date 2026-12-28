import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { trackOf } from '@/sound/shared/speech/index.test-only';

import { spoken } from '../../lines';
import { callerOf } from '../../speaking';
import { HUMAN_TO } from '../../speaking/index.test-only';
import { callFor, calling, counted } from './call';
import { CALLS } from './calls';

const RATE = 8000;
const SEEDS = Array.from({ length: 300 }, (_, seed) => seed * 7919 + 13);

const NAME = 'Mey Buzbof';

/** The longest call a phone stands there for, once its last ring is answered. */
const LONGEST = 17;

const textOf = (n: number, seed: number) =>
  callFor(n, seed, NAME)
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
    assert.deepEqual(callFor(9, 77, NAME), callFor(9, 77, NAME));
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
        const { samples, rate } = calling(callFor(n, seed, NAME), RATE);
        assert.ok(samples.length / rate < LONGEST, textOf(n, seed));
      }
    }
  });

  it('still brings English and human throats to the floors that have neither', () => {
    const deep = SEEDS.map((seed) => callFor(HUMAN_TO + 10, seed, NAME));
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
      const { lines, voice } = callFor(1, seed, NAME);
      const list = CALLS.find((each) => each.lines.includes(lines[0].text));
      if (list?.who === 'child') assert.ok(voice.hertz >= 265);
      if (list?.who === 'man') assert.ok(voice.hertz <= 135);
    }
  });
});

/** The frames that crackle in a line said to `name`, and whether a voice is in any. */
const crackles = (name: string | null) => {
  const line = spoken('listen, {name}. now wait.', 1, { name });
  const { crackle, voicing } = trackOf(line, callerOf(1, 3)).curves;
  const lost = [...crackle.keys()].filter((at) => crackle[at] === 1);
  return { lost, voiced: lost.some((at) => (voicing[at] ?? 0) > 0) };
};

describe('callFor, to somebody with a name', () => {
  const NAMES = [NAME, 'Xix Xixxix', 'Bib Bibbib', 'Quq Weycoh', null];
  const naming = SEEDS.filter((seed) => textOf(1, seed).includes(NAME));

  it('says it on about one call in five', () => {
    const share = naming.length / SEEDS.length;
    assert.ok(share > 0.13 && share < 0.27, String(share));
  });

  it('says it whole on the floors where words fall apart', () => {
    for (const n of [30, HUMAN_TO + 10]) {
      assert.ok(SEEDS.some((seed) => textOf(n, seed).includes(NAME)));
    }
  });

  it('is the same call for another name or none, but for the name', () => {
    for (const n of [1, 30]) {
      for (const seed of SEEDS) {
        const calls = NAMES.map((name) => callFor(n, seed, name));
        const heard = calls.map(({ lines, voice, pause }, at) => ({
          voice,
          pause,
          said: lines.map(({ text }) =>
            text.replaceAll(NAMES[at] ?? '…', '{name}'),
          ),
          lasts: lines.map((line) => trackOf(line, voice).ticks),
        }));
        for (const other of heard) assert.deepEqual(other, heard[0]);
      }
    }
  });

  it('says the words after the name at the same moment', () => {
    const levels = NAMES.map((name) => {
      const voice = callerOf(1, 3, 'woman');
      const line = spoken('do not let {name} in the room.', 1, { name });
      return trackOf(line, voice).curves.voicing.slice(-500);
    });
    for (const level of levels) assert.deepEqual(level, levels[0]);
  });

  it('crackles where there is no name, and only there', () => {
    assert.deepEqual(crackles(NAME).lost, []);
    assert.ok(crackles(null).lost.length > 800);
    assert.equal(crackles(null).voiced, false);
  });
});

describe('calling', () => {
  it('is made in pieces, and is the same sound whatever their size', () => {
    const call = callFor(2, 5, NAME);
    const whole = calling(call, RATE);
    assert.equal(whole.render(Infinity), true);
    const pieced = calling(call, RATE);
    let pieces = 0;
    while (!pieced.render(512)) pieces += 1;
    assert.ok(pieces > 10);
    assert.deepEqual(pieced.samples, whole.samples);
  });

  it('is within range, and heard to its last line', () => {
    const seed =
      SEEDS.find((each) => callFor(1, each, NAME).lines.length > 2) ?? 0;
    const { samples, render } = calling(callFor(1, seed, NAME), RATE);
    render(Infinity);
    assert.ok(samples.every((sample) => Math.abs(sample) <= 1));
    const last = samples.slice(-RATE);
    assert.ok(last.some((sample) => Math.abs(sample) > 0.3));
  });
});
