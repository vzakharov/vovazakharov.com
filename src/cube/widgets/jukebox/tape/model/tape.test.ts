import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { songsOf } from '../../songs';
import { tapeOf } from './tape';

const RATE = 22_050;
/** Seconds, enough for a bar of nearly anything. */
const HEARD = 2;

const songs = songsOf([{ from: 0, to: 125 * 26 }], '4242');

const forceOf = (samples: Float32Array): number =>
  Math.sqrt(
    samples.reduce((sum, each) => sum + each * each, 0) / samples.length,
  );

describe('tapeOf', () => {
  it('has every kind of music about as loud, none of it clipped', () => {
    const forces = songs.map((song) => {
      const from = Math.round(((song.to - song.from) / 2) * RATE);
      const [left, right] = tapeOf(song, RATE)(from, HEARD * RATE);
      for (const ear of [left, right]) {
        assert.ok(ear.every((sample) => Math.abs(sample) < 1.01));
      }
      return [song.groove, forceOf(left) + forceOf(right)] as const;
    });
    for (const [groove, force] of forces) {
      assert.ok(force > 0.05, `${groove} is hardly heard: ${String(force)}`);
      assert.ok(force < 0.8, `${groove} drowns the rest: ${String(force)}`);
    }
  });

  it('sounds the same whichever piece of it is come to first', () => {
    const [song] = songs;
    if (song === undefined) throw new Error('No song');
    const [whole] = tapeOf(song, RATE)(0, 6 * RATE);
    const [late] = tapeOf(song, RATE)(4 * RATE, 2 * RATE);
    const off = late.map((sample, n) =>
      Math.abs(sample - (whole[4 * RATE + n] ?? 0)),
    );
    assert.ok(off.every((each) => each < 1e-3));
  });
});
