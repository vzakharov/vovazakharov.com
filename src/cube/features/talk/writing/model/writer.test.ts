import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Written } from '@/cube/shared/backend-protocol';

import type { Heard } from '../../listening';
import { signOf, SILENT_SIGN } from '../../signs';
import { writing } from './writer';

const STILL: Heard = {
  f1: 500,
  f2: 1500,
  f3: 2500,
  damp: 1,
  voicing: 0,
  hiss: 0,
  hissCentre: 3000,
  hissWidth: 2000,
  semitones: 0,
};

const sounds = {
  silence: {},
  ee: { voicing: 1, f1: 270, f2: 2300 },
  ah: { voicing: 1, f1: 720, f2: 1000 },
  mm: { voicing: 0.4, f1: 270, f2: 1000, damp: 10 },
  ss: { hiss: 0.4, hissCentre: 5200 },
  sh: { hiss: 0.4, hissCentre: 2900 },
} satisfies Record<string, Partial<Heard>>;

type Sound = keyof typeof sounds;

const held = (sound: Sound, frames: number, also: Partial<Heard> = {}) =>
  Array.from({ length: frames }, () => ({
    ...STILL,
    ...sounds[sound],
    ...also,
  }));

/** What is written of `frames`, given one at a time. */
function written(frames: readonly Heard[], writer = writing()): Written[] {
  writer.begin();
  const signs = frames.flatMap((frame) => writer.write([frame]));
  return [...signs, ...writer.end()];
}

const kinds = (signs: readonly Written[]) =>
  signs.map((one) => {
    const sign = signOf(one.sign);
    return sign.kind === 'hiss' ? `hiss ${String(sign.hertz)}` : sign.kind;
  });

describe('writer', () => {
  it('every sound is written as the sign it is like, where it begins', () => {
    const signs = written([
      ...held('silence', 20),
      ...held('ss', 12),
      ...held('ee', 20),
      ...held('silence', 8),
      ...held('ah', 20),
      ...held('mm', 15),
      ...held('sh', 12),
    ]);
    assert.deepEqual(kinds(signs), [
      'rest',
      'hiss 5000',
      'mouth',
      'rest',
      'mouth',
      'hum',
      'hiss 3000',
    ]);
    assert.deepEqual(
      signs.map(({ at }) => at),
      [0, 20, 32, 52, 60, 80, 95],
    );
    const [ee, ah] = [
      signOf(signs[2]?.sign ?? SILENT_SIGN),
      signOf(signs[4]?.sign ?? SILENT_SIGN),
    ];
    assert.ok(ee.kind === 'mouth' && ah.kind === 'mouth');
    assert.ok(ee.open < ah.open && ee.front > ah.front);
  });

  it('a voice going up is written higher, and a louder one louder', () => {
    const signs = written([
      ...held('ah', 30),
      ...held('mm', 20, { semitones: 3 }),
      ...held('ah', 30, { voicing: 0.3, semitones: -3 }),
    ]);
    const [first, up, down] = signs;
    assert.ok(first !== undefined && up !== undefined && down !== undefined);
    assert.ok(up.high > first.high && down.high < first.high);
    assert.ok(down.loud < first.loud);
  });

  it('a sign is told before it ends, and at the latest 80 ms after it began', () => {
    const writer = writing();
    writer.begin();
    const frames = [...held('silence', 20), ...held('ah', 60)];
    const toldAt = frames.flatMap((frame, t) =>
      writer.write([frame]).map((sign) => ({ ...sign, late: t - sign.at })),
    );
    assert.deepEqual(
      toldAt.map(({ late }) => late),
      [8, 8],
    );
    assert.deepEqual(writer.end(), []);
  });

  it('a sound that begins as the key goes up is written still', () => {
    for (const frames of [1, 2, 3, 4]) {
      const signs = written([...held('ah', 30), ...held('ss', frames)]);
      assert.deepEqual(kinds(signs), ['mouth', 'hiss 5000']);
      assert.equal(signs[1]?.at, 30);
    }
  });

  it('a press starts from nothing said', () => {
    const writer = writing();
    written(held('ah', 40), writer);
    assert.equal(written(held('ss', 20), writer)[0]?.at, 0);
  });
});
