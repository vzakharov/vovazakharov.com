import type { Ranged } from '@/kernel/shared/typings';

import type { METRES } from '@/arcade/entities/theme';

import type { FamilyName, Piece } from '../../band';

/**
 * When something is struck in a bar or a few, a letter to a step: `X` hard, `x`
 * as a rule, `-` softly, `2` and `3` so many times over in the one step, and
 * not at all where a dot is.
 */
type Strokes = string;

/** A drummer's hands and feet, by what is struck. */
export type Drumming = Partial<Record<Piece, Strokes>>;

/** What is danced to: how a bar goes, whatever is played over it. */
export type Groove = {
  metre: keyof typeof METRES;
  /** Seconds the first beat of a bar takes. */
  beat: Ranged;
  /** Which notes lean, and how far into their pair the second of two comes: a half is straight. */
  swing: Ranged & { of: 'eighths' | 'sixteenths' };
  drums: Drumming;
  /** What comes in once a song has got going. */
  more: Drumming;
  /** What the last bar of a phrase breaks into instead, from its middle on. */
  fill: Drumming;
  /**
   * Bass lines by the step: the chord's root, its third, its fifth, the octave,
   * and `A`, a step short of the next chord; a dot holds, a dash is silent.
   */
  basses: readonly string[];
  /**
   * When a chord is struck: `x` lets go of it at once, `X` holds it to the next,
   * a dash is silent. A guitar that plays riffs holds a bass line's letters too.
   */
  comps: readonly string[];
  /** Whose groove it is: strangers may sing over it, and never play the bass or the chords. */
  home?: FamilyName;
  /** How busy a tune over it is, from 0 to 1. */
  busy: Ranged;
  /** How hard all of it together is driven, for what is to sound worn out. */
  wornOut?: number;
};

/** How the notes of a bar lean. */
export const STRAIGHT = { of: 'eighths', from: 0.5, to: 0.5 } as const;
export const LOOSE = { of: 'sixteenths', from: 0.52, to: 0.58 } as const;
export const SWUNG = { of: 'eighths', from: 0.6, to: 0.67 } as const;
