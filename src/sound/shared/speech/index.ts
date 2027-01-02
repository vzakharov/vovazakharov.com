/**
 * A voice with no recording behind it: words turned into phones, which go by
 * their ARPAbet names, and phones into samples, said by a throat, a whisper, a
 * buzzer or a whistle.
 */

export { endless, type Moment, type Stretch } from './endless';
export { sounded, spelt } from './letters';
export {
  type Line,
  PAUSE,
  type Shift,
  type Tune,
  type Tuned,
  type Uttered,
} from './line';
export { type Lips, lipsOf } from './lips';
export { CONSONANTS, isPhone, isVowel, type Phone, VOWELS } from './phone';
export { type Curve, FRAME_SECONDS } from './track';
export { mouthed, settled, uttering } from './utter';
export type { Source, Timbre, Voice, Voiced } from './voice';
