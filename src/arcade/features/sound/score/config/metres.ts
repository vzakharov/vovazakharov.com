import type { Likely } from './modes';

/** A bar, in steps a sixteenth note long. */
export type Metre = Likely & {
  /** How many steps each of its beats has: what is stressed is where one begins. */
  beats: readonly number[];
  /** The beats a snare answers on. */
  answers: readonly number[];
};

export const METRE_NAMES = [
  'common',
  'waltz',
  'jig',
  'tresillo',
  'seven',
  'five',
] as const;
export type MetreName = (typeof METRE_NAMES)[number];

export const METRES: Record<MetreName, Metre> = {
  common: { beats: [4, 4, 4, 4], answers: [1, 3], odds: 58 },
  waltz: { beats: [4, 4, 4], answers: [1, 2], odds: 9 },
  jig: { beats: [6, 6], answers: [1], odds: 12 },
  /** Three, three and two eighths. */
  tresillo: { beats: [6, 6, 4], answers: [2], odds: 9 },
  seven: { beats: [4, 4, 6], answers: [2], odds: 7 },
  five: { beats: [6, 6, 4, 4], answers: [2, 3], odds: 5 },
};

/** The ways a beat of so many steps can be cut, each with how busy it is, from 0 to 1. */
export const CUTS: Record<
  4 | 6,
  ReadonlyArray<readonly [cut: readonly number[], busy: number]>
> = {
  4: [
    [[4], 0],
    [[2, 2], 0.35],
    [[3, 1], 0.4],
    [[1, 3], 0.55],
    [[2, 1, 1], 0.65],
    [[1, 1, 2], 0.7],
    [[1, 2, 1], 0.75],
    [[1, 1, 1, 1], 1],
  ],
  6: [
    [[6], 0],
    [[4, 2], 0.3],
    [[2, 4], 0.4],
    [[2, 2, 2], 0.5],
    [[3, 3], 0.45],
    [[3, 1, 2], 0.6],
    [[2, 2, 1, 1], 0.8],
  ],
};
