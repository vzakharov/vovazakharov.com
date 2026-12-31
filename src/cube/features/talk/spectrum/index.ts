/**
 * Sound as numbers: samples brought down to the rate speech is heard at, their
 * spectra a hop at a time, and the arithmetic both hearing and writing do on
 * what comes of them. What it says is `listening`'s.
 */

export {
  median,
  nearestIn,
  percentile,
  spaced,
  tracked,
} from './model/arithmetic';
export { slowing } from './model/slowing';
export {
  binsIn,
  hanning,
  HEARD_AT,
  HEARD_HOP,
  hissOf,
  loudness,
  type Reading,
  signalOf,
  spectraLive,
  spectraWhole,
} from './model/spectrum';
