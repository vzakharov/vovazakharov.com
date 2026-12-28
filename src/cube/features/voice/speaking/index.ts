/**
 * Who speaks in the cube and how they are heard: each one's voice on each
 * floor, the visitor's wordless sounds, the announcements and hellos written
 * out for them in English, and the loudspeaker or earpiece they come through.
 * Bending a line to a floor's tongue is `lines`', and screaming is `scream`'s.
 */

export {
  among,
  type Dice,
  diceOf,
  rollsUnder,
  type Some,
  span,
  wholeBetween,
} from './model/chance';
export type { Line, Word } from './model/line';
export { DIGITS, type Moment, SCRIPT, type Scripted } from './model/script';
export { earpiece, inTurn, type Paced } from './model/speaker';
export { utter } from './model/utter';
export {
  breath,
  firstShrink,
  flat,
  landing,
  mutter,
  secondShrink,
  SHRINKS,
  vocal,
  voiced,
  waking,
  wonder,
} from './model/vocal';
export {
  callerOf,
  mannequinVoice,
  type Speaker,
  type Throat,
  voiceOf,
} from './model/voice';
export { wavOf } from './model/wav';
