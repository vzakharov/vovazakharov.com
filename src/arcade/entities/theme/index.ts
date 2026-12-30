/**
 * How a tune is thought up, whatever plays it: its scale and metre, the motif
 * it is made of, the chords under it and which of several is easiest to sing
 * back. What a machine's game makes of one is `sound`'s.
 */

export {
  type Metre,
  METRE_NAMES,
  type MetreName,
  METRES,
} from './config/metres';
export {
  type InMode,
  MODE_NAMES,
  type ModeName,
  MODES,
  type Suited,
  type Temper,
} from './config/modes';
export { FORMS } from './config/plans';
export {
  chordOver,
  foldedInto,
  isSound,
  isTone,
  nearest,
  pitchAt,
  roundTo,
  type Scale,
  type Scaled,
  type WithDegree,
} from './lib/scale';
export type { Bars, Ground } from './model/ground';
export { chordsOf } from './model/harmony';
export { graced } from './model/melody';
export {
  drawn,
  type Line,
  type Motif,
  type Tone,
  type WithMotif,
} from './model/motif';
export {
  barOf,
  endToEnd,
  paletteOf,
  type Span,
  startsOf,
  stepsOf,
  stressOf,
} from './model/rhythm';
export { bestTheme, type Busy, type Roots, type Theme } from './model/theme';
