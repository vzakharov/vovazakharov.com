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

/** Every word there is after a station's own. */
export const STATION_WORDS: readonly string[] = [
  ...Object.values(TELLING),
  ...PLAIN,
];

/** How many whole syllables Dahnencode has, a consonant either side of a vowel, and how many words of two. */
const SYLLABLES = 2000;
const WORDS = SYLLABLES * SYLLABLES;
/** Spreads near numbers far apart among the words, no two to one: it has no factor of `WORDS`'s. */
const SPREAD = 1_234_567;
/** What undoes it: the two multiplied are one over so many times `WORDS`. */
const GATHERED = 2_958_903;
/** How many bits a crossroads' number has, each way. */
const WAY_BITS = 14;

/** The place of a crossroads along the curve that fills the floor square by square, so that near ones have near numbers. */
function placeOnCurve([i, j]: Crossroads): number {
  let place = 0;
  for (let bit = 0; bit < WAY_BITS; bit += 1)
    place += (((i >> bit) & 1) + 2 * ((j >> bit) & 1)) * 4 ** bit;
  return place;
}

/** The crossroads at a place along that curve. */
function crossroadsOnCurve(place: number): Crossroads {
  let [i, j] = [0, 0];
  for (let bit = 0; bit < WAY_BITS; bit += 1) {
    const quarter = Math.floor(place / 4 ** bit) % 4;
    i += quarter % 2 << bit;
    j += (quarter >> 1) << bit;
  }
  return [i, j];
}

/** One whole syllable: the last of a longer number's, since a small one's own may be a letter or two. */
const syllable = (nth: number): string => encode(SYLLABLES + nth).slice(-3);

/** The numbers of the syllables that start with `start`. */
const syllablesFrom = (start: string): number[] =>
  Array.from({ length: SYLLABLES }, (_, nth) => nth).filter((nth) =>
    syllable(nth).startsWith(start),
  );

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

/**
 * The crossroads whose stations' own words start with `start`, in lower case,
 * all those of one word together, and the words in no order anyone would see.
 * Some are off the floor, and most have no station.
 */
export function* crossroadsNamed(
  start: string,
): Generator<Iterable<Crossroads>, void> {
  const firsts = syllablesFrom(start.slice(0, 3));
  const seconds = syllablesFrom(start.slice(3));
  const words = firsts.length * seconds.length;
  for (let nth = 0; nth < words; nth += 1) {
    const word = (nth * SPREAD) % words;
    const first = firsts[Math.floor(word / seconds.length)] ?? 0;
    const second = seconds[word % seconds.length] ?? 0;
    const place = ((first * SYLLABLES + second) * GATHERED) % WORDS;
    const count = Math.ceil((4 ** WAY_BITS - place) / WORDS);
    yield Array.from({ length: count }, (_, by) =>
      crossroadsOnCurve(place + by * WORDS),
    );
  }
}
