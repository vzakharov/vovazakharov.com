import type { Ranged } from '@/kernel/shared/typings';

import type { Tune } from './line';
import type { Pitched } from './voice';

/** A curve's value at a second of a line. */
export type Key = readonly [at: number, value: number];

/** The pitch a throat only ticks at, in hertz, and how far off it one tick is from the next, in semitones. */
const TICKS_AT = 70;
const TICKS_STRAY = 2.5;

/** How much of a vowel is sung out before the throat gives, and the seconds that takes and one stray tick after another. */
const HOLDS = 0.3;
const GIVES = 0.04;
const TICK = 0.03;

/**
 * The pitch over the vowel a phrase ends on, `level` being what it would have
 * within a phrase, in semitones over the voice's own.
 */
type Ending = (over: Ranged, level: number, voice: Pitched) => Key[];

const falling: Ending = ({ from, to }, level, { lilt }) => [
  [from + 0.3 * (to - from), level],
  [to, level - 4 * lilt],
];

/** What the pitch does on the vowel that ends a phrase, by the tune of that. */
export const ENDINGS: Record<Tune, Ending> = {
  fall: falling,
  flat: falling,
  rise: ({ from, to }, level, { lilt }) => [
    [from + 0.2 * (to - from), level - lilt],
    [to, level + 7 * Math.max(lilt, 0.5)],
  ],
  creak: ({ from, to }, level, { lilt, hertz }) => {
    const ticks = 12 * Math.log2(TICKS_AT / hertz);
    const gives = from + HOLDS * (to - from);
    const begins = gives + GIVES;
    return [
      [from, level],
      [gives, level - lilt],
      ...Array.from(
        { length: Math.max(1, Math.floor((to - begins) / TICK)) },
        (_, nth): Key => [
          begins + nth * TICK,
          ticks + (nth % 2 === 0 ? TICKS_STRAY : -TICKS_STRAY),
        ],
      ),
    ];
  },
};
