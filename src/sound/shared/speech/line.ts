import type { WithText } from '@/kernel/shared/typings';

import type { Phone } from './phone';

const TUNES = ['fall', 'rise', 'flat', 'creak'] as const;

/**
 * Where the pitch goes as what is said ends: down as a statement's does, up as
 * a question's, nowhere, as a machine reads, or so far down that the throat
 * only ticks.
 */
export type Tune = (typeof TUNES)[number];

/** What a sound's first and its second resonance are scaled by. */
export type Shift = readonly [first: number, second: number];

/** One sound of a line, as it is to be said. */
export type Uttered = {
  phone: Phone;
  /** A vowel the word leans on: longer, and higher where the line has a tune. */
  stress?: boolean;
  /**
   * Sung rather than said: the pitch it starts at, in semitones over the
   * voice's own, held unless `slide` says where it ends.
   */
  note?: number;
  /** The pitch a sound with a `note` ends at, in semitones. */
  slide?: number;
  /** How long it lasts, in beats of the voice's pace, in place of its own length. */
  beats?: number;
  /** How long it is against its usual self: 1 unless said otherwise. */
  long?: number;
  /** How far an accent moves it off its phone's own place in the mouth, diphthong and all. */
  shift?: Shift;
  /** What the pitch does on this vowel, a phrase ending on it before the line is over. */
  ends?: Tune;
  /** Whether the throat only ticks over it, and over whatever is next to it that creaks too. */
  creaks?: boolean;
  /** How loud it is against its usual self: 1 unless said otherwise. */
  loud?: number;
  /** Seconds it takes to swell from, and die into, the sounds beside it. */
  ease?: number;
  /**
   * Part of a name, all of which takes the same time whichever it is: heard,
   * or lost in the line's crackle.
   */
  named?: 'heard' | 'lost';
};

/** Something to say, its `text` being what a subtitle would show, and how it ends. */
export type Tuned = WithText & { tune: Tune };

/** What is heard. */
export type Line = Tuned & { phones: readonly Uttered[] };

export const PAUSE: Uttered = { phone: 'pau' };
