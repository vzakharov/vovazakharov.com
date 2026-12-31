/**
 * Hears speech as the cube's own mouth would say it: samples in, at the rate
 * `spectrum` slows them to, and its curves out as they come. What they are
 * written as is `writing`'s.
 */

export { type CanBegin, type Heard, listening } from './model/listener';
export { PLAIN_THROAT, SAID_AT, STILL_MOUTH } from './model/tone';
