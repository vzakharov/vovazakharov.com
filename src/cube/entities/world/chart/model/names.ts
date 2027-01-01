import { encode } from 'dahnencode';

import type { Crossroads } from '../../line';

/** What a station is to its town: where its two through lines meet, where one goes on into the next town, where a line ends, or none of these. */
export type StopKind = 'hub' | 'gate' | 'end' | 'plain';

/** What is told of a station by its name. */
const TELLING = { hub: 'Central', gate: 'Gate', end: 'End' } as const;

/** What one is called where there is nothing to tell. None of it is to be found there. */
const PLAIN = [
  'Road',
  'Street',
  'Park',
  'Hill',
  'Lane',
  'Square',
  'Bridge',
  'Fields',
  'Green',
  'Common',
  'Yard',
  'Wharf',
  'Court',
  'Wood',
] as const;

/** How many whole syllables Dahnencode has, a consonant either side of a vowel, and how many words of two. */
const SYLLABLES = 2000;
const WORDS = SYLLABLES * SYLLABLES;
/** Spreads near numbers far apart among the words, no two to one: it has no factor of `WORDS`'s. */
const SPREAD = 1_234_567;
/** How many bits a crossroads' number has, each way. */
const WAY_BITS = 14;

/** The place of a crossroads along the curve that fills the floor square by square, so that near ones have near numbers. */
function placeOnCurve([i, j]: Crossroads): number {
  let place = 0;
  for (let bit = 0; bit < WAY_BITS; bit += 1)
    place += (((i >> bit) & 1) + 2 * ((j >> bit) & 1)) * 4 ** bit;
  return place;
}

/** One whole syllable: the last of a longer number's, since a small one's own may be a letter or two. */
const syllable = (nth: number): string => encode(SYLLABLES + nth).slice(-3);

/**
 * What the station at a crossroads is called: two syllables of Dahnencode, no
 * others' among the four million crossroads next to it, and a word after them
 * that says what the station is, or, where it is nothing to speak of, one
 * `word` draws.
 */
export function stationName(
  at: Crossroads,
  kind: StopKind,
  word: number,
): string {
  const nth = (placeOnCurve(at) * SPREAD) % WORDS;
  const own = syllable(Math.floor(nth / SYLLABLES)) + syllable(nth % SYLLABLES);
  const after = kind === 'plain' ? PLAIN[word % PLAIN.length] : TELLING[kind];
  return `${own.charAt(0).toUpperCase()}${own.slice(1)} ${after}`;
}
