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
const BY_TWOS = { 4: [2, 2], 6: [2, 2, 2] } as const;

export const BASSES = {
  pulse: { cuts: BY_TWOS, tones: 'RRRRRRRR' },
  octaves: { cuts: BY_TWOS, tones: 'RORORORO' },
  fifths: { cuts: WHOLE, tones: 'R5R5' },
  gallop: { cuts: { 4: [2, 1, 1], 6: [2, 1, 1, 2] }, tones: 'RRRRRR555RRA' },
  walk: { cuts: WHOLE, tones: 'R35A' },
  broken: { cuts: BY_TWOS, tones: 'R5O5R5O5' },
  bounce: { cuts: { 4: [3, 1], 6: [4, 2] }, tones: 'ROROR5OA' },
  held: { cuts: WHOLE, tones: 'R...' },
  halves: { cuts: WHOLE, tones: 'R.5.' },
} as const satisfies Record<string, Figure>;
export type BassName = keyof typeof BASSES;
