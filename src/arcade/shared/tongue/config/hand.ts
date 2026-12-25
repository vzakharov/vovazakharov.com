/**
 * The strokes that may stand at one place of a letter, and how many of them a
 * script knows: what recurs from letter to letter and makes them one family.
 * An empty one leaves the place bare, and every script knows it.
 */
type Place = { knows: number; of: readonly string[] };

/** The places a letter fills together, beside how many letters are built so. */
type Plan = readonly [places: readonly string[], weight: number];

/** A way letters are built, of which many scripts can be rolled. */
export type Build = {
  places: Readonly<Record<string, Place>>;
  plans: readonly Plan[];
  /** How many lit dots a letter has, at the least and at the most. */
  ink: readonly [number, number];
};

/** Which way a line runs. */
export type WithRuns = { runs: 'right' | 'left' };

/** What may be done to a whole script: the other way round, or upside down. */
export type Turn = 'as is' | 'aside' | 'over';

/** The most sounds a kind of writing has letters for. */
export type Room = {
  consonants: number;
  vowels: number;
  /** How many consonants may close a syllable; many where absent. */
  codas?: number;
  /** Whether two consonants may open a syllable. */
  clusters?: boolean;
};

/** A kind of writing. */
export type Hand = WithRuns & {
  room: Room;
  /** The turns a script of it may take. */
  turns: readonly Turn[];
} & (
    | {
        /** A letter to a sound, or to a syllable, each a shape of its own. */
        writes: 'sounds' | 'syllables';
        letters: Build;
        /** What a letter that ends a word grows, where the hand has such. */
        tail?: string;
      }
    | {
        /** A letter to a syllable, built of its sounds. */
        writes: 'blocks';
        onset: Build;
        vowel: Build;
        /** Absent where a closing consonant is a letter by itself. */
        coda?: Build;
      }
  );
