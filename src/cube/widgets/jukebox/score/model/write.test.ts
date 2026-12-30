import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { songsOf } from '../../songs';
import { written } from './write';

const songs = Array.from({ length: 6 }, (_, n) =>
  songsOf([{ from: 0, to: 125 * 9 }], String(311 + n)),
).flat();

describe('written', () => {
  it('has somebody playing from the first bar of a song to its last', () => {
    for (const song of songs) {
      const { tones, blows } = written(song);
      const bar = (song.to - song.from) / song.bars;
      const played = new Set(
        [...tones, ...blows].map(({ soundsAt }) =>
          Math.floor((soundsAt + 0.02) / bar),
        ),
      );
      for (let n = 0; n < song.bars; n += 1) {
        assert.ok(
          played.has(n),
          `${song.groove} is silent in bar ${String(n)}`,
        );
      }
    }
  });

  it('writes no note that begins after the song is over, or is out of hearing', () => {
    for (const song of songs) {
      const { tones, blows } = written(song);
      for (const { soundsAt, loudness } of [...tones, ...blows]) {
        assert.ok(soundsAt >= 0 && soundsAt < song.to - song.from + 0.05);
        assert.ok(loudness > 0 && loudness < 1.6);
      }
      for (const { atSemitone, by } of tones) {
        const said = `${by} at ${String(atSemitone)} in ${song.groove}`;
        assert.ok(atSemitone >= 24 && atSemitone <= 108, said);
      }
    }
  });
});
