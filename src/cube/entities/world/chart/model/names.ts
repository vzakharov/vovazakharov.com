import { encode } from 'dahnencode';

/** What a station is to its town: where its two through lines meet, where one goes on into the next town, or neither of these. */
export type StopKind = 'hub' | 'gate' | 'plain';

/**
 * What is told of a station by the word after its own: what it is, or, where
 * that is nothing to speak of, something there is none of to be found there.
 * **One more word in a list gives every station of its kind another.**
 */
const AFTER = {
  plain: [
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
    'Heath',
    'End',
  ],
  hub: ['Central'],
  gate: ['Gate'],
} as const satisfies Record<StopKind, readonly string[]>;

const KINDS = ['plain', 'hub', 'gate'] as const satisfies StopKind[];

/** A station by its number among all the places one of its `kind` may be. */
export type Numbered = { kind: StopKind; number: number };

/** How many whole syllables Dahnencode has, a consonant either side of a vowel, and how many words of two. */
const SYLLABLES = 2000;
const WORDS = SYLLABLES * SYLLABLES;
/**
 * Spreads near numbers far apart among the words, no two to one, having no
 * factor of `WORDS`'s: on the metro's floor no two places within 40 crossroads
 * of each other begin with one syllable.
 */
const SPREAD = 1_294_319;
/** What undoes it: the two multiplied are one over so many times `WORDS`. */
const GATHERED = 3_915_279;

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
  nameOf: (numbered: Numbered) => string;
  /**
   * The stations whose own words start with `start`, in lower case, all those
   * of one word together, and the words in no order anyone would see. Most
   * places have no station, so many of these are not there.
   */
  numberedBy: (start: string) => Generator<readonly Numbered[], void>;
};

/**
 * The names on a floor with so many places a station of each kind may be at. A
 * station is called by its place's number and nothing else, so it keeps its
 * name whatever comes or goes about it. Its own word is the one at its number:
 * the words come round again within a kind no more often than it has words to
 * put after them, and each time round has another.
 */
export function namesOn(places: Readonly<Record<StopKind, number>>): Names {
  /** How many numbers the kinds before `kind` take. */
  const firstOf = (kind: StopKind): number =>
    KINDS.slice(0, KINDS.indexOf(kind)).reduce(
      (all, before) => all + places[before],
      0,
    );
  for (const kind of KINDS) {
    if (places[kind] > WORDS * AFTER[kind].length)
      throw new RangeError(`More of a kind, ${kind}, than names for them`);
  }

  function nameOf({ kind, number }: Numbered): string {
    const words = AFTER[kind];
    const word = ((firstOf(kind) + number) * SPREAD) % WORDS;
    const own =
      syllable(Math.floor(word / SYLLABLES)) + syllable(word % SYLLABLES);
    const after = (word + Math.floor(number / WORDS)) % words.length;
    return `${own.charAt(0).toUpperCase()}${own.slice(1)} ${words[after] ?? ''}`;
  }

  /** Every station that may have the word at `word`, the kinds surest to be there first. */
  const numberedAs = (word: number): Numbered[] =>
    KINDS.toReversed().flatMap((kind) => {
      const from = (word * GATHERED - firstOf(kind)) % WORDS;
      const least = from < 0 ? from + WORDS : from;
      const times = Math.max(0, Math.ceil((places[kind] - least) / WORDS));
      return Array.from(
        { length: times },
        (_, time): Numbered => ({ kind, number: least + time * WORDS }),
      );
    });

  function* numberedBy(start: string): Generator<readonly Numbered[], void> {
    const firsts = syllablesFrom(start.slice(0, 3));
    const seconds = syllablesFrom(start.slice(3));
    const words = firsts.length * seconds.length;
    for (let turn = 0; turn < words; turn += 1) {
      const at = (turn * SPREAD) % words;
      const first = firsts[Math.floor(at / seconds.length)] ?? 0;
      const second = seconds[at % seconds.length] ?? 0;
      yield numberedAs(first * SYLLABLES + second);
    }
  }

  return { nameOf, numberedBy };
}
