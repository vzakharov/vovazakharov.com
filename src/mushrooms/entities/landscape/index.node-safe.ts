/**
 * The scenery's places, shapes and sounds: grass that is the same when the eye
 * walks back to it, where the sun, moon and clouds stand, the line of the
 * hills, and the voices of the rain and the crickets.
 */

export { groundAt, RANGES } from './ui/backdrop-tones';
export type { Blade } from './ui/brow';
export { PUFF_REACH } from './ui/cloud-puffs';
export {
  cloudOverMoon,
  moonAt,
  moonUp,
  onTheSun,
  sunOnScreen,
  sunSunk,
} from './ui/dusk-sky';
export { DuskVoice, morningComes } from './ui/dusk-voice';
export { grainStrips } from './ui/grain';
export {
  BLADE_OVERHANG,
  downAt,
  paintSprouts,
  type Refusal,
  type Tuft,
  tuftColours,
  tuftSizeAt,
  type Turf,
  turfAt,
  type WithTuft,
} from './ui/grass';
export {
  type Cell,
  cellOf,
  cellSeed,
  cellTufts,
  type Lawn,
  LAWN_CELL,
  type LawnLayout,
  LiveLawn,
  regrowTufts,
  type Sprout,
  sproutOn,
  TUFTS_PER_CELL,
} from './ui/lawn';
export {
  fillMottles,
  type Mottle,
  MOTTLE_DEPTH,
  mottleIn,
  paintMottles,
  ringOf,
  shownAs,
  type ShownMottle,
  shownMottles,
  SOFT_EDGE,
} from './ui/mottles';
export { azimuthAt, type Clouded, crestAcross, skyClouds } from './ui/panorama';
export { cloudAt } from './ui/rain-sky';
export type { RainSound, RainTapped } from './ui/rain-view';
export { RainVoice, whoosh } from './ui/rain-voice';
export { SEAM_REACH, SEAM_STEPS, seamCrest, seamTop } from './ui/skyline';
export {
  type HilledHorizon,
  horizonAt,
  placeSun,
  type Standing,
  SUN_GLOW_REACH,
  SUN_RAY_REACH,
  type SunControls,
  type Sunned,
  type SunWashed,
  type SunWashedScreen,
  washRings,
} from './ui/sun-layout';
