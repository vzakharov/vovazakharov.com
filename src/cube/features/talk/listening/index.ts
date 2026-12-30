/**
 * Hears speech as the cube's own mouth would say it: samples in, at `HEARD_AT`,
 * and its curves out as they come. What they are written as is `writing`'s.
 */

export { median, nearestIn, percentile, spaced } from './model/arithmetic';
export { type Heard, type Listener, listening } from './model/listener';
export { slowing } from './model/slowing';
export { HEARD_AT, HEARD_HOP } from './model/spectrum';
