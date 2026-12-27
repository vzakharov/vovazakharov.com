/**
 * A machine's sound hardware: the kinds of sound board there were, the wave
 * each gives a part, and what is written to its channels turned into samples.
 * Pitch is in semitones, 69 being 440 Hz, and volume goes from 0 to 15. The
 * instruments are `band`'s.
 */

export {
  type BoardName,
  DUTIES,
  type Part,
  type Singing,
} from './config/boards';
export { loudnessOf } from './lib/loudness';
export { type Chip, chipOf } from './model/chip';
export { boxed, voiced } from './model/render';
export type { Pitched, Row, Timbred, Track, Wave, Waved } from './model/track';
