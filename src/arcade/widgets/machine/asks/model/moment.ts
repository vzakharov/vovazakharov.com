/**
 * When a machine nobody plays is looked at: by the clock of all who pass, or so
 * long after its title came up for whoever stands there.
 */
export type Moment = { epochMs: number } | { sinceTitleMs: number };

/** `moment` in milliseconds, by its own clock. */
export const msOf = (moment: Moment): number =>
  'epochMs' in moment ? moment.epochMs : moment.sinceTitleMs;

/** Milliseconds between two moments; endless between those of different clocks. */
export const msApart = (one: Moment, other: Moment): number =>
  'epochMs' in one === 'epochMs' in other
    ? Math.abs(msOf(one) - msOf(other))
    : Infinity;
