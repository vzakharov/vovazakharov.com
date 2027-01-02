import type { Ranged } from '@/kernel/shared/typings';

import { giving, type Key } from './creak';
import type { Tune } from './line';
import type { Pitched } from './voice';

/** How much of a vowel is sung out before the throat gives. */
const HOLDS = 0.3;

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
    const gives = from + HOLDS * (to - from);
    return [
      [from, level],
      [gives, level - lilt],
      ...giving({ from: gives, to }, hertz),
    ];
  },
};
