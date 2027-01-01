import type { Span } from '@/arcade/entities/theme';

import type { Hit, Loud, Voicing } from '../../band';
import type { Singing } from '../../board';

/** How a note is sounded, whatever sounds it. */
type Way = Loud & {
  /** How stirred up a game has to be for it to sound, from 0 to 1. */
  stirredBy: number;
};

export type Note = Span &
  Way &
  (({ part: Singing } & Voicing) | { part: 'drums'; hit: Hit });

/** Seconds a step takes when nothing presses, and when everything does. */
export type Pace = { easy: number; pressed: number };

/** Notes that go together, to be sounded once or round and round. */
export type Passage = {
  stepCount: number;
  tempo: Pace;
  notes: readonly Note[];
};

/** Passages played round. */
export type Looping = { loop: readonly Passage[] };

export const sung = (
  part: Singing,
  { onset: at, stepsLong }: Span,
  semitone: number,
  how: Partial<Way & Voicing> = {},
): Note => ({
  part,
  onset: at,
  stepsLong,
  semitone,
  also: [],
  loudShare: 1,
  stirredBy: 0,
  ...how,
});

export const struck = (
  at: number,
  hit: Hit,
  loudShare = 1,
  stirredBy = 0,
): Note => ({
  part: 'drums',
  onset: at,
  stepsLong: 1,
  hit,
  loudShare,
  stirredBy,
});
