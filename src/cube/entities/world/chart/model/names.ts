import { encode } from 'dahnencode';

import { TOWN } from '../../line';

/** What a station is to its town: where its two through lines meet, where one goes on into the next town, where a line ends, or none of these. */
export type StopKind = 'hub' | 'gate' | 'end' | 'plain';

/** How many of a kind a town has at the most, and the words that tell of them. */
type Telling = { atMost: number; words: readonly string[] };

/** What is told of a station by the word after its own: what it is, or, where that is nothing to speak of, something there is none of to be found there. */
const KINDS = {
  hub: { atMost: 1, words: ['Central'] },
  gate: { atMost: 4, words: ['Gate'] },
  end: { atMost: 15, words: ['End'] },
  plain: {
    /** Every corner inside a town: no dice ever give it more stations than that. */
    atMost: (TOWN - 1) ** 2,
    words: [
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
      'Garden',
    ],
  },
} as const satisfies Record<StopKind, Telling>;

const KINDS_TOLD = [
  'hub',
  'gate',
  'end',
  'plain',
] as const satisfies StopKind[];

/**
 * What the next station of a `kind` is told as in a town that has `told` so
 * many of it: once it has the most there are names for, as one of no kind. So
 * whatever a world's dice are, no town runs out.
 */
export const kindTold = (kind: StopKind, told: number): StopKind =>
  told < KINDS[kind].atMost ? kind : 'plain';

/** A station by where it comes: which of its kind it is `inTown`, from 0, and how many towns come before that one. */
export type Ranked = { kind: StopKind; town: number; inTown: number };

/** How many whole syllables Dahnencode has, a consonant either side of a vowel, and how many words of two. */
const SYLLABLES = 2000;
const WORDS = SYLLABLES * SYLLABLES;
/** Spreads near numbers far apart among the words, no two to one: it has no factor of `WORDS`'s. */
const SPREAD = 1_234_567;
/** What undoes it: the two multiplied are one over so many times `WORDS`. */
const GATHERED = 2_958_903;

/** One whole syllable: the last of a longer number's, since a small one's own may be a letter or two. */
const syllable = (nth: number): string => encode(SYLLABLES + nth).slice(-3);

/** The numbers of the syllables that start with `start`. */
const syllablesFrom = (start: string): number[] =>
  Array.from({ length: SYLLABLES }, (_, nth) => nth).filter((nth) =>
    syllable(nth).startsWith(start),
  );

/** A station's own word, without the one that says what it is. */
export const ownWord = (name: string): string =>
  name.slice(0, name.indexOf(' '));

/** The names of a floor's stations. */
type Names = {
  /**
   * What a station is called: two syllables of Dahnencode, which a few others
   * far off share, and a word that says what it is. No two stations have both.
   */
  nameOf: (ranked: Ranked) => string;
  /**
   * The stations whose own words start with `start`, in lower case, all those
   * of one word together, and the words in no order anyone would see. Most
   * towns have fewer of a kind than they may, so many of these are not there.
   */
  rankedBy: (start: string) => Generator<readonly Ranked[], void>;
};

/**
 * The names on a floor of so many `towns`. Each kind of station is counted
 * along the floor by itself, and a station's own word is the one at its number:
 * so the words come round again within a kind no more often than it has words
 * to put after them, and each time round has another.
 */
export function namesOn(towns: number): Names {
  /** How many numbers the kinds before `kind` take. */
  const firstOf = (kind: StopKind): number =>
    KINDS_TOLD.slice(0, KINDS_TOLD.indexOf(kind)).reduce(
      (all, before) => all + towns * KINDS[before].atMost,
      0,
    );
  for (const kind of KINDS_TOLD) {
    const { atMost, words }: Telling = KINDS[kind];
    if (towns * atMost > WORDS * words.length)
      throw new RangeError(`More of a kind, ${kind}, than names for them`);
  }

  function nameOf({ kind, town, inTown }: Ranked): string {
    const { atMost, words }: Telling = KINDS[kind];
    const number = town * atMost + inTown;
    const word = ((firstOf(kind) + number) * SPREAD) % WORDS;
    const own =
      syllable(Math.floor(word / SYLLABLES)) + syllable(word % SYLLABLES);
    const after = (word + Math.floor(number / WORDS)) % words.length;
    return `${own.charAt(0).toUpperCase()}${own.slice(1)} ${words[after] ?? ''}`;
  }

  /** Every station that may have the word at `word`, those a town is likelier to have first. */
  const rankedAs = (word: number): Ranked[] =>
    KINDS_TOLD.flatMap((kind) => {
      const { atMost } = KINDS[kind];
      const from = (word * GATHERED - firstOf(kind)) % WORDS;
      const least = from < 0 ? from + WORDS : from;
      const times = Math.max(0, Math.ceil((towns * atMost - least) / WORDS));
      return Array.from({ length: times }, (_, time): Ranked => {
        const number = least + time * WORDS;
        return {
          kind,
          town: Math.floor(number / atMost),
          inTown: number % atMost,
        };
      });
    }).toSorted((a, b) => a.inTown - b.inTown);

  function* rankedBy(start: string): Generator<readonly Ranked[], void> {
    const firsts = syllablesFrom(start.slice(0, 3));
    const seconds = syllablesFrom(start.slice(3));
    const words = firsts.length * seconds.length;
    for (let turn = 0; turn < words; turn += 1) {
      const at = (turn * SPREAD) % words;
      const first = firsts[Math.floor(at / seconds.length)] ?? 0;
      const second = seconds[at % seconds.length] ?? 0;
      yield rankedAs(first * SYLLABLES + second);
    }
  }

  return { nameOf, rankedBy };
}
