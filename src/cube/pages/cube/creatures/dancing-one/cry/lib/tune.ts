import type { Sampled } from '@/sound/shared/signal';

import type { ShutIn } from '@/cube/features/voice';
import { songsOf, type Stereo, tapeOf } from '@/cube/widgets/jukebox';

import { stumbling } from './stumbling';

/** The rate a tune is made at: what is over half of it is lost in the paper. */
const RATE = 24_000;

/** Seconds of a song that are ever got to: no heave of a cry is longer. */
const TUNE_LASTS = 7;

/** Seconds an evening's song is reckoned to last, whose opening alone is heard. */
const SONG_LASTS = 125;

/** What of which song the two of them would be dancing to as `night` falls. */
export function openingOf(night: number) {
  const [song] = songsOf([{ from: 0, to: SONG_LASTS }], String(night));
  if (song === undefined) throw new Error('A night with no music in it');
  return { song, rate: RATE, fromSample: 0, count: TUNE_LASTS * RATE };
}

/** A `piece` made of an opening, in one ear. */
export const tuneOf = ([left, right]: Stereo): Sampled => ({
  samples: Float32Array.from(
    left,
    (sample, nth) => (sample + (right[nth] ?? 0)) / 2,
  ),
});

/** The cry of whoever has `tune` to dance to and no room for it. */
export const cryingTo =
  (tune: Sampled): ShutIn =>
  (seed, seconds, rate) =>
    stumbling({ ...tune, rate: RATE }, seed, seconds, rate);

/** The cry of the evening of `night`, made there and then: a fifth of a second that no page has to spare. */
export function atOnce(night: number): ShutIn {
  const { song, rate, fromSample, count } = openingOf(night);
  return cryingTo(tuneOf(tapeOf(song, rate)(fromSample, count)));
}
