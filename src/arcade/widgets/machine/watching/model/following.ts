/** How many ticks a watcher keeps behind the last word of a play, for the next to come in time. */
const BEHIND = 12;

/** How many ticks off that is still right. */
const NEAR = 4;

/** How many more ticks behind than that is caught up with at once. */
const FAR = 45;

/**
 * How many ticks into somebody else's play its watcher is, `gone` ticks after
 * they were `at`, the play known up to its tick `until` alone. It goes a
 * little faster where it has fallen behind and slower where it has run close,
 * so that word coming unevenly does not show.
 */
export function followed(at: number, until: number, gone: number): number {
  const late = until - at - BEHIND;
  if (late > FAR) return until - BEHIND;
  const off = Math.sign(late) * Math.max(0, Math.abs(late) - NEAR);
  const pace = Math.min(2, Math.max(0.5, 1 + off / 16));
  return Math.max(at, Math.min(until, at + gone * pace));
}
