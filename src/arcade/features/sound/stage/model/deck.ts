import type { Hushing } from '@/kernel/shared/typings';

import type { Samples } from '../../chip';

/** Something that sounds, until `at` at the latest once it is cut. */
export type Sounding = { cut: (at: number) => void };

/**
 * Where a machine's sound goes: to a loudspeaker, or to a tape. Times are in
 * seconds on its own clock. Stopped, it silences all of it within a few
 * milliseconds, and lets go of it.
 */
export type Deck = Hushing & {
  playhead: () => number;
  /** Has a channel of the tune sound `samples` from `at` on. */
  tune: (channel: number, samples: Samples, at: number) => Sounding;
  /** Has `samples` sound from `at` on, whatever the tune does. */
  over: (samples: Samples, at: number) => Sounding;
  /** Keeps a channel of the tune silent for a while; one that begins before the last has ended takes its place. */
  hush: (channel: number, from: number, until: number) => void;
};
