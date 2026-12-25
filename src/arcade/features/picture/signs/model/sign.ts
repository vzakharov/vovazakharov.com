import type { KindId, Words } from '@/arcade/entities/game';

/** What a card says of its things without a word. */
export const SIGNS = [
  /** The stick is pushed. */
  'stick',
  /** The button is pressed. */
  'button',
  /** The two on either side come together. */
  'meets',
  /** The first comes down on the second. */
  'above',
  /** The first comes at the back of the second. */
  'behind',
  /** The first runs into the second in a dash; by itself, the dash. */
  'dash',
  /** The two meet, being of one colour; by itself, a change of colour. */
  'colour',
  /** What is after comes of what is before. */
  'gives',
  /** What is before is no more. */
  'gone',
  /** Every one of what is after. */
  'all',
  /** Several of what is after; twice over, too many. */
  'many',
  /** The first goes after the second. */
  'after',
  /** The first goes away from the second. */
  'away',
  /** What is before it goes, or is, on that side. */
  'left',
  'right',
  'together',
  /** Walled in. */
  'shut',
  /** One after another, as they light up. */
  'order',
  /** The end of the board. */
  'edge',
  'falls',
  /** Somewhere else at once. */
  'warp',
  /** Held where it is. */
  'still',
  /** A life is lost. */
  'death',
  'points',
  /** A while. */
  'time',
  /** The round is won. */
  'round',
] as const;
export type Sign = (typeof SIGNS)[number];

/** One thing in a line of a card: a kind of the game's, or a sign. */
export type Shown = { kind: KindId } | { sign: Sign };

/** A line of a card: a rebus, and what is written by it. */
export type Line = { shows: readonly Shown[]; says: string };

type Plain = Words['card'][number];

/** What a machine says, its card's lines with their rebus or with no more than the kinds they are of. */
export type Told = {
  [Part in keyof Words]: Part extends 'card'
    ? ReadonlyArray<Plain | Line>
    : Words[Part];
};

export const shownIn = (line: Plain | Line): readonly Shown[] =>
  'shows' in line ? line.shows : line.kinds.map((kind) => ({ kind }));
