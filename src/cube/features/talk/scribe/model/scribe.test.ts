import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Talking,
  talkingSchema,
  type Written,
} from '@/cube/shared/backend-protocol';

import { toneOf } from '../../listening/index.test-only';
import { signOf } from '../../signs';
import { HEARD_AT } from '../../spectrum';
import { scribe } from './scribe';

/** Three vowels a third of a second long, a hush between them. */
const SENTENCE = Float32Array.from(
  [
    { voicing: 1, f1: 300, f2: 2200, f3: 3000 },
    { voicing: 1, f1: 700, f2: 1200, f3: 2500 },
    { voicing: 1, f1: 320, f2: 850, f3: 2300 },
  ].flatMap((mouth) => [
    ...toneOf(33, mouth),
    ...new Float64Array(HEARD_AT / 10),
  ]),
);

/** Samples in a hundredth of a second, as the microphone's come. */
const PIECE = HEARD_AT / 100;

/** What a press of `samples` is written as, message by message. */
function pressed(written: ReturnType<typeof scribe>, samples = SENTENCE) {
  const said: Talking[] = [...written({ part: 'begin', sampleRate: HEARD_AT })];
  for (let from = 0; from < samples.length; from += PIECE) {
    const piece = samples.slice(from, from + PIECE);
    said.push(...written({ part: 'sound', samples: piece }));
  }
  return [...said, ...written({ part: 'end' })];
}

const signsOf = (said: readonly Talking[]): Written[] =>
  said.flatMap((one) => (one.talk === 'signs' ? one.signs : []));

describe('scribe', () => {
  it('a press is told in signs, in order, and ended by one hush', () => {
    const said = pressed(scribe());
    for (const one of said) talkingSchema.parse(one);
    const long = Math.floor(SENTENCE.length / PIECE);
    assert.deepEqual(said.at(-1), { talk: 'hush', at: long });
    assert.equal(said.filter(({ talk }) => talk === 'hush').length, 1);
    const at = signsOf(said).map((sign) => sign.at);
    assert.deepEqual(
      at,
      [...new Set(at)].toSorted((a, b) => a - b),
    );
    assert.ok(at.every((frame) => frame < long));
    const mouths = signsOf(said).filter(
      ({ sign }) => signOf(sign).kind === 'mouth',
    );
    assert.ok(mouths.length >= 3);
  });

  it('messages leave the socket room for the steps of a walk', () => {
    const said = pressed(scribe());
    const seconds = SENTENCE.length / HEARD_AT;
    assert.ok(said.length <= 13 * seconds + 2);
  });

  it('a press begins afresh after another, and one of nothing is a bare hush', () => {
    const written = scribe();
    pressed(written);
    assert.deepEqual(pressed(written, new Float32Array(0)), [
      { talk: 'hush', at: 0 },
    ]);
    const [first] = signsOf(pressed(written));
    assert.ok(first !== undefined && first.at < 20);
  });
});
