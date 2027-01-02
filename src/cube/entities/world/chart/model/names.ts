import { encode } from 'dahnencode';

import type { Numbered } from '@/kernel/shared/typings';

/** What stations are numbered by: a town's one hub, the one gate each side of it has, and the crossroads of any other. */
const NUMBERED_KINDS = ['plain', 'hub', 'gate'] as const;
type Count = (typeof NUMBERED_KINDS)[number];
const KINDS = [...NUMBERED_KINDS, 'end'] as const;

/** What a station is to its town: where its two through lines meet, where one goes on into the next town, where no line goes on from, or none of these. */
export type StopKind = (typeof KINDS)[number];

/**
 * What is told of a station by the word after its own: what it is, or, where
 * that is nothing to speak of, something there is none of to be found there.
 * No word is in two lists. **A list may only have words added at its end, or one
 * put in another's place**: `afterOf` says whom either renames, and any other
 * change to it renames the floor.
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
    'Meadow',
  ],
  end: [
    'End',
    'Edge',
    'Verge',
    'Brink',
    'Limits',
    'Bounds',
    'Border',
    'Buffers',
    'Reach',
    'Halt',
    'Stop',
    'Fringe',
    'Margin',
    'Close',
    'Rim',
    'Rest',
    'Outpost',
  ],
  hub: ['Central'],
  gate: ['Gate'],
} as const satisfies Record<StopKind, readonly string[]>;

/** A station by its number among all the places one of its `kind` may be, an end being told of by its crossroads as a plain one is. */
export type StopNumber = Numbered & { kind: StopKind };
const countOf = (kind: StopKind): Count => (kind === 'end' ? 'plain' : kind);

export const isSamePlace = (one: StopNumber, other: StopNumber): boolean =>
  countOf(one.kind) === countOf(other.kind) && one.number === other.number;

/** One of the `rounds` stations that share an own word, by the number of that word and which of them it is. */
type Sharing = { ownNumber: number; nthSharing: number; rounds: number };

/** What falls for the `nth` word of a list among the stations that share an own word. */
export type AfterDie = (ownNumber: number, nth: number) => number;

/**
 * Which of `words` comes after a station's own, no two that share that having
 * the same. The first of the list are dealt out among them, one each, and every
 * word past those takes the place of one of them or of none, as its die falls,
 * which makes all the words about as common. So a word added at the list's end
 * renames the stations that get it, and one put in another's place those that
 * had that one, and no others.
 */
export function afterOf(
  words: readonly string[],
  { ownNumber, nthSharing, rounds }: Sharing,
  dieOf: AfterDie,
): string {
  const taken = words.findLastIndex(
    (_, nth) =>
      nth >= rounds && dieOf(ownNumber, nth) % (nth + 1) === nthSharing,
  );
  return words[taken === -1 ? (ownNumber + nthSharing) % rounds : taken] ?? '';
}

/** How many whole syllables Dahnencode has, a consonant either side of a vowel, and how many words of two. */
const SYLLABLES = 2000;
const WORDS = SYLLABLES * SYLLABLES;
/**
 * Spreads near numbers far apart among the words, no two to one, having no
 * factor of `WORDS`'s: on the metro's floor no two places within 40 crossroads
 * of each other begin with one syllable.
 */
const SPREAD = 1_294_319;
/** `SPREAD`'s inverse modulo `WORDS`. */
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
  nameOf: (numbered: StopNumber) => string;
  /**
   * The stations whose own words start with `start`, in lower case, all those
   * of one word together, and the words in no order anyone would see. Most
   * places have no station, so many of these are not there, and a plain one may
   * be an end.
   */
  numberedBy: (start: string) => Generator<readonly StopNumber[], void>;
};

/**
 * The names on a floor with so many places a station of each kind may be at. A
 * station is called by its place's number and nothing else, so it keeps its
 * name whatever comes or goes about it, but for what the second word tells. Its
 * own word is the one at its number: the words come round again no more often
 * than there are words to put after them, and each time round has another.
 */
export function namesOn(
  places: Readonly<Record<Count, number>>,
  dieOf: AfterDie,
): Names {
  /** How many numbers those counted before take. */
  const firstOf = (count: Count): number =>
    NUMBERED_KINDS.slice(0, NUMBERED_KINDS.indexOf(count)).reduce(
      (all, before) => all + places[before],
      0,
    );
  /** How many stations may share an own word. */
  const roundsOf = (count: Count): number => Math.ceil(places[count] / WORDS);
  for (const kind of KINDS) {
    if (roundsOf(countOf(kind)) > AFTER[kind].length)
      throw new RangeError(`More of a kind, ${kind}, than names for them`);
  }

  function nameOf({ kind, number }: StopNumber): string {
    const count = countOf(kind);
    const own = ((firstOf(count) + number) * SPREAD) % WORDS;
    const [first, second] = [Math.floor(own / SYLLABLES), own % SYLLABLES];
    const word = syllable(first) + syllable(second);
    const after = afterOf(
      AFTER[kind],
      {
        ownNumber: own,
        nthSharing: Math.floor(number / WORDS),
        rounds: roundsOf(count),
      },
      dieOf,
    );
    return `${word.charAt(0).toUpperCase()}${word.slice(1)} ${after}`;
  }

  /** Every station that may have the word at `word`, those surest to be there first. */
  const numberedAs = (word: number): StopNumber[] =>
    NUMBERED_KINDS.toReversed().flatMap((kind) => {
      const from = (word * GATHERED - firstOf(kind)) % WORDS;
      const least = from < 0 ? from + WORDS : from;
      const times = Math.max(0, Math.ceil((places[kind] - least) / WORDS));
      return Array.from(
        { length: times },
        (_, time): StopNumber => ({ kind, number: least + time * WORDS }),
      );
    });

  function* numberedBy(start: string): Generator<readonly StopNumber[], void> {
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
