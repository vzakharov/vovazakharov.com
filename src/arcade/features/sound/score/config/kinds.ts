import type { Suited } from './modes';

/** What a score is, at large. */
export const SCORE_KINDS = [
  /** A tune with everything to it. */
  'tune',
  /** A bass that goes round and a phrase now and then. */
  'groove',
  /** The tune and itself, some bars behind. */
  'round',
  /** Two figures of different length going round against each other. */
  'phases',
  /** A few slow notes and what is left of them. */
  'drift',
  /** Two to four low notes, faster as it goes on. */
  'heart',
  /** One note that wails, higher as it goes on. */
  'siren',
  /** Nothing, until it gets dangerous. */
  'hush',
] as const;
export type ScoreKind = (typeof SCORE_KINDS)[number];

export const KIND_WEIGHTS: Record<ScoreKind, Suited> = {
  tune: { weight: 34, suits: { haste: 14, calm: 6, threat: 4 } },
  groove: { weight: 10, suits: { haste: 12, threat: 4 } },
  round: { weight: 5, suits: { puzzle: 14, calm: 4 } },
  phases: { weight: 5, suits: { puzzle: 16, calm: 6 } },
  drift: { weight: 3, suits: { calm: 20, puzzle: 4 } },
  heart: { weight: 6, suits: { threat: 16 } },
  siren: { weight: 3, suits: { threat: 4, haste: 6 } },
  hush: { weight: 1.5, suits: { threat: 3, calm: 2 } },
};

/** What a machine with no chip has circuits for. */
export const CIRCUIT_KINDS: ReadonlySet<ScoreKind> = new Set([
  'heart',
  'siren',
  'hush',
]);

/** What sounds under and around a tune. */
export const DRESSES = [
  'none',
  /** The chord as one trembling note, held. */
  'spin',
  /** The same, short, off the beat. */
  'stabs',
  /** The chord's tones one after another. */
  'roll',
  /** The tune again, softer and a little late. */
  'echo',
  /** A chord tone under each of the tune's stressed notes. */
  'shadow',
  /** One long tone a bar, moving as little as it can. */
  'counter',
] as const;
export type Dress = (typeof DRESSES)[number];

/**
 * What a bass does in a bar: how it cuts a beat of so many steps, and a letter
 * for each note's tone of the chord: root, third, fifth, octave, one that
 * steps to the next root, and a dot for the last one held on.
 */
type Figure = { cuts: Record<4 | 6, readonly number[]>; tones: string };

const WHOLE = { 4: [4], 6: [6] } as const;
const EVEN = { 4: [2, 2], 6: [2, 2, 2] } as const;

export const BASSES = {
  pulse: { cuts: EVEN, tones: 'RRRRRRRR' },
  octaves: { cuts: EVEN, tones: 'RORORORO' },
  fifths: { cuts: WHOLE, tones: 'R5R5' },
  gallop: { cuts: { 4: [2, 1, 1], 6: [2, 1, 1, 2] }, tones: 'RRRRRR555RRA' },
  walk: { cuts: WHOLE, tones: 'R35A' },
  broken: { cuts: EVEN, tones: 'R5O5R5O5' },
  bounce: { cuts: { 4: [3, 1], 6: [4, 2] }, tones: 'ROROR5OA' },
  held: { cuts: WHOLE, tones: 'R...' },
  halves: { cuts: WHOLE, tones: 'R.5.' },
} as const satisfies Record<string, Figure>;
export type BassName = keyof typeof BASSES;
