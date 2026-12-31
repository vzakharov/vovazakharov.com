import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '@/sound/shared/signal';

import type { Heard } from '../../listening';
import { packedMouth } from './packing';
import { type Said, saying } from './saying';

const VOWEL: Heard = {
  f1: 700,
  f2: 1200,
  f3: 2500,
  damp: 1,
  voicing: 1,
  hiss: 0,
  hissCentre: 4000,
  hissWidth: 2000,
  semitones: 2,
};

/** Frames in a message. */
const LONG = 8;

const MOUTH = packedMouth(Array.from({ length: LONG }, () => VOWEL));

/** `count` messages of a held vowel, each as it is said by `seed`'s voice and comes in time. */
function held(count: number, seed = 3): Said[] {
  const voice = saying(seed);
  return Array.from({ length: count }, (_, i) =>
    voice.say({ at: i * LONG, mouth: MOUTH }, (i + 1) * 0.08),
  ).filter((said) => said !== null);
}

/** What is heard of `said`, laid over one another as each is due. */
function together(said: readonly Said[]): Float32Array {
  const [first] = said;
  const last = said.at(-1);
  if (first === undefined || last === undefined) return new Float32Array(0);
  const place = ({ at, rate }: Said): number =>
    Math.round((at - first.at) * rate);
  const whole = new Float32Array(place(last) + last.samples.length);
  for (const one of said) {
    for (const [n, sample] of one.samples.entries()) {
      whole[place(one) + n] = (whole[place(one) + n] ?? 0) + sample;
    }
  }
  return whole;
}

const rmsOf = (samples: Float32Array): number => {
  let sum = 0;
  for (const sample of samples) sum += sample ** 2;
  return Math.sqrt(sum / samples.length);
};

/** The furthest one sample of `samples` is from the next. */
const steepest = (samples: Float32Array): number =>
  peakOf(samples.slice(1).map((sample, n) => sample - (samples[n] ?? 0)));

describe('saying', () => {
  it('joins the messages of a press into one sound', () => {
    const whole = together(held(12));
    const { rate } = held(1)[0] ?? { rate: 0 };
    const at = (seconds: number) => Math.round(seconds * rate);
    const inside = together(held(1)).slice(at(0.03), at(0.075));
    assert.ok(peakOf(whole) < 1);
    assert.ok(steepest(whole.slice(at(0.03), -at(0.03))) < 0.45);
    const middle = whole.slice(at(0.2), at(0.7));
    assert.ok(Math.abs(rmsOf(middle) / rmsOf(inside) - 1) < 0.35);
  });

  it('begins and ends in silence', () => {
    const whole = together(held(5));
    assert.ok(Math.abs(whole[0] ?? 1) < 1e-3);
    assert.ok(Math.abs(whole.at(-1) ?? 1) < 0.02);
  });

  it('is the same for everybody who hears it, and another for another voice', () => {
    assert.deepEqual(held(4), held(4));
    assert.notDeepEqual(held(4), held(4, 4));
  });
});
