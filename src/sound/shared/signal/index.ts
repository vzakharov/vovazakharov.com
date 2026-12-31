/**
 * Sound as bare samples, whatever it is of: noise, filters, and how loud the
 * loudest of it is. Pitches are in hertz, rates in samples a second. A voice
 * made of these is `speech`.
 */

export { bandpass, filterOf, resonator, share } from './filters';
export { levelled, peakOf } from './levels';
export { noise } from './noise';
export type {
  Loud,
  Rated,
  RatedSamples,
  Rendering,
  Sampled,
  Samples,
} from './rendering';
