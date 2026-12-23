import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lineFor } from './line-for';
import { reliefFor, screamFor, SCREAMS } from './scream';
import { powerIn } from './spectrum.test-kit';
import { utter, uttering } from './utter';
import { mannequinVoice, voiceOf } from './voice';

const RATE = 16_000;
const screams = (seed: number) =>
  Array.from({ length: SCREAMS }, (_, which) => screamFor(seed, which));

describe('screamFor', () => {
  it('has a different scream for every number, and for every mannequin', () => {
    const texts = [...screams(3), ...screams(4)].map(({ phones }) =>
      JSON.stringify(phones),
    );
    assert.equal(new Set(texts).size, texts.length);
    assert.deepEqual(screams(3), screams(3));
  });

  it('is over inside the turn it is given', () => {
    const TURN = 2.7;
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const line of [...screams(seed), reliefFor(seed)]) {
        const { samples } = uttering(line, mannequinVoice(seed), RATE);
        const seconds = samples.length / RATE;
        assert.ok(seconds > 0.6 && seconds < TURN, `${line.text}: ${seconds}`);
      }
    }
  });

  it('is sharper than anything said: more above a kilohertz than under it', () => {
    const lean = (samples: Float32Array) =>
      powerIn(samples, RATE, 1000, 5000) / powerIn(samples, RATE, 100, 900);
    const spoken = utter(lineFor('hello', 4, 5), voiceOf('somewhere', 4), RATE);
    const cried = utter(screamFor(3, 0), mannequinVoice(3), RATE);
    assert.ok(lean(cried) > 4 * lean(spoken));
  });
});

describe('mannequinVoice', () => {
  it('is each mannequin’s own, high and torn', () => {
    const voices = [1, 2, 3, 4].map((seed) => mannequinVoice(seed));
    assert.equal(new Set(voices.map(({ hertz }) => hertz)).size, 4);
    assert.ok(voices.every(({ hertz, rough = 0 }) => hertz > 200 && rough > 0));
  });
});

describe('uttering', () => {
  it('says in pieces what is said at once', () => {
    const line = screamFor(3, 1);
    const voice = mannequinVoice(3);
    const said = uttering(line, voice, RATE);
    assert.equal(said.render(0), false);
    while (!said.render(999));
    assert.deepEqual(said.samples, utter(line, voice, RATE));
  });
});
