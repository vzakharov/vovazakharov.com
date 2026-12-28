<<<<<<< HEAD
/**
 * What goes into a frame of `/cube` before it is drawn: its shaders, how the
 * player's eye is, close to a machine or dying or still used to daylight, and
 * the way to have one drawn at a set pose and instant.
 */

export { absorbedAfter } from './lib/absorption';
export { adapted, lensAdapted } from './lib/adaptation';
export { halfAcrossOf } from './lib/camera';
export { dyingAt, eyeOf, stagedDeath } from './lib/dying';
export { lensOf } from './lib/lit-stage';
=======
export { shaderOf } from './floor';
>>>>>>> origin/main
export {
  absorbedAfter,
  adapted,
  halfAcrossOf,
  lensAdapted,
  lensOf,
  outdoorSources,
  OUTSIDE_LENS,
  type OutsideLens,
} from './lens';
export { centreOf, seatAt } from './machines';
export { dyingAt, eyeOf, stagedDeath } from './others';
export {
  type CubePlayHook,
  type InsideSet,
  type OutsideSet,
  PLAY_HOOK,
  PLAY_INSTANT,
  PLAY_QUERY,
} from './start';
