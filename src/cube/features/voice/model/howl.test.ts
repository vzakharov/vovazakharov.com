import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { powerIn } from '@/sound/shared/signal/index.test-only';
import { uttering } from '@/sound/shared/speech';

import { screamOf } from './howl';
import { reliefFor } from './relief';
import { utter } from './utter';
import { mannequinVoice } from './voice';

const RATE = 32_000;

function made(seed: number, turn: number): Float32Array {
  const { samples, render } = screamOf(seed, turn, RATE);
  render(Number.POSITIVE_INFINITY);
  return samples;
}

const TURNS = Array.from({ length: 12 }, (_, turn) => made(3, turn));

describe('screamOf', () => {
  it('is never the same twice, nor another mannequin’s, but one for everyone', () => {
    const heard = [...TURNS, made(4, 0)].map((samples) =>
      samples.slice(20_000, 20_050).join(','),
    );
    assert.equal(new Set(heard).size, heard.length);
    assert.deepEqual(made(3, 1), TURNS[1]);
  });

  it('is loud, never clips, and is over inside the turn it is given', () => {
    const TURN = 2.7;
    for (const samples of TURNS) {
      const peak = Math.max(...samples.map((sample) => Math.abs(sample)));
      assert.ok(peak > 0.5 && peak < 1, `peaks at ${String(peak)}`);
      const seconds = samples.length / RATE;
      assert.ok(seconds > 0.9 && seconds < TURN, `${String(seconds)} s`);
    }
  });

  it('hurts: as much from 2 to 4 kHz as under the open vowel', () => {
    for (const samples of TURNS) {
      const held = samples.subarray(0.4 * RATE, 0.8 * RATE);
      assert.ok(
        powerIn(held, RATE, 2000, 4000) > powerIn(held, RATE, 100, 600),
      );
    }
  });

  it('is made in pieces as it is made at once', () => {
    const { samples, render } = screamOf(3, 1, RATE);
    assert.equal(render(0), false);
    while (!render(999));
    assert.deepEqual(samples, TURNS[1]);
  });
});

describe('mannequinVoice', () => {
  it('is each mannequin’s own, a man’s and hoarse', () => {
    const voices = [1, 2, 3, 4].map((seed) => mannequinVoice(seed));
    assert.equal(new Set(voices.map(({ hertz }) => hertz)).size, 4);
    assert.ok(voices.every(({ hertz, rough = 0 }) => hertz < 150 && rough > 0));
  });
});

describe('uttering', () => {
  it('says in pieces what is said at once', () => {
    const line = reliefFor(3);
    const voice = mannequinVoice(3);
    const said = uttering(line, voice, RATE);
    assert.equal(said.render(0), false);
    while (!said.render(999));
    assert.deepEqual(said.samples, utter(line, voice, RATE));
  });
});
