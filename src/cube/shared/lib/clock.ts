import type { Clock } from '@/nature/shared/lib/seen';

const HOUR_MS = 3_600_000;

/** `ms` since the epoch, as `Date.now()` gives it, on the shared clock. */
export const clockAt = (ms: number): Clock => ({
  hour: Math.floor(ms / HOUR_MS),
  seconds: (ms % HOUR_MS) / 1000,
});
