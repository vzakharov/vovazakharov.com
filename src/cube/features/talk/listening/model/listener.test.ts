import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { median } from './arithmetic';
import { type Heard, listening, TOLD_AFTER } from './listener';
import { HEARD_HOP } from './spectrum';
import { PLAIN_THROAT, toneOf } from './tone';

/** Frames past those a sound begins with. */
const steady = (frames: readonly Heard[]) => frames.slice(20, -5);

const middle = (frames: readonly Heard[], name: keyof Heard) =>
  median(steady(frames).map((frame) => frame[name]));

const heardOf = (samples: Float64Array) => {
  const listener = listening();
  listener.begin();
  return listener.hear(Float32Array.from(samples));
};

describe('listener', () => {
  for (const [name, f1, f2, f3] of [
    ['"ah"', 700, 1200, 2500],
    ['"ee"', 300, 2200, 3000],
    ['"oo"', 320, 850, 2300],
  ] as const) {
    it(`${name} of the cube's own mouth is heard as it was shaped`, () => {
      const frames = heardOf(toneOf(100, { voicing: 1, f1, f2, f3 }));
      assert.ok(Math.abs(Math.log(middle(frames, 'f1') / f1)) < 0.12);
      assert.ok(Math.abs(Math.log(middle(frames, 'f2') / f2)) < 0.12);
      // A sound that never stops is part of the room by and by.
      assert.ok(middle(frames, 'voicing') > 0.25);
    });
  }

  it('a voice is heard as high as it is', () => {
    const frames = heardOf(toneOf(100, { voicing: 1, semitones: 7 }));
    assert.ok(Math.abs(middle(frames, 'semitones') - 7) < 0.5);
    assert.equal(PLAIN_THROAT.hertz, 115);
  });

  it('silence is told as silence', () => {
    for (const { voicing, hiss } of heardOf(new Float64Array(HEARD_HOP * 50))) {
      assert.equal(voicing, 0);
      assert.equal(hiss, 0);
    }
  });

  it('speech is heard the same in whatever pieces it comes', () => {
    const samples = Float32Array.from(toneOf(60, { voicing: 1 }));
    const [whole, pieces] = [listening(), listening()];
    whole.begin();
    pieces.begin();
    const inPieces: Heard[] = [];
    for (let from = 0; from < samples.length; from += 77) {
      inPieces.push(...pieces.hear(samples.subarray(from, from + 77)));
    }
    const all = whole.hear(samples);
    assert.deepEqual(inPieces, all);
    assert.ok(all.length >= 60 - TOLD_AFTER - 2);
  });

  it('a vowel held for a minute stays that vowel', () => {
    const listener = listening();
    const press = Float32Array.from(
      toneOf(300, { voicing: 1, f1: 700, f2: 1200 }),
    );
    let last: Heard[] = [];
    for (let i = 0; i < 20; i += 1) {
      listener.begin();
      last = listener.hear(press);
    }
    assert.ok(Math.abs(Math.log(middle(last, 'f1') / 700)) < 0.12);
    assert.ok(Math.abs(Math.log(middle(last, 'f2') / 1200)) < 0.12);
  });
});
