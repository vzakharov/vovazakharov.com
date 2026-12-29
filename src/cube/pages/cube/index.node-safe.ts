/**
 * What goes into a frame of `/cube` before it is drawn: its shaders, how the
 * player's eye is, close to a machine or dying or still used to daylight, and
 * the way to have one drawn at a set pose and instant.
 */

export { shaderOf } from './floor';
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
export { cryAt, firstOf, sheetId } from './pinned';
export {
  type CubePlayHook,
  type InsideSet,
  type OutsideSet,
  PLAY_HOOK,
  PLAY_INSTANT,
  PLAY_QUERY,
<<<<<<< HEAD
} from './lib/play';
export { centreOf, seatAt, takenFrom } from './lib/seat';
export { shaderOf } from './lib/shader';
=======
} from './start';
>>>>>>> origin/main
