import type { Clock } from '@/nature/shared/lib/seen';

/** The shared clock's instant, in ms since the epoch: its minute picks where a portal leads. */
export type AtEpoch = { epochMs: number };

export const SECOND_MS = 1000;

export const HOUR_MS = 3_600_000;

/** `ms` since the epoch, as `Date.now()` gives it, on the shared clock. */
export const clockAt = (ms: number): Clock => ({
  hour: Math.floor(ms / HOUR_MS),
  seconds: (ms % HOUR_MS) / 1000,
});

/** A thing of one beat of a room's happenings, by the beat's number. */
export type Counted = { beat: number };
