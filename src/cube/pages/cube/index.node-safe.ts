/**
 * What goes into a frame of `/cube` before it is drawn: its shaders, the state
 * of the player's eye, what a pinned drawing does, and the way to have a frame
 * drawn at a set pose and instant.
 */

export { creaturesOut } from './creatures';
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
export { centreOf, seatAt, takenFrom } from './machines';
export { dyingAt, eyeOf, stagedDeath } from './others';
<<<<<<< HEAD
export { drawInk, type DrawnThere, drawSheet, type WithDrawing } from './paper';
export { cryAt, sheetId, stillOn, STIRS_BEFORE, worldWith } from './pinned';
=======
export { cryAt, firstOf, sheetId, worldWith } from './pinned';
>>>>>>> origin/creatures
export {
  type CubePlayHook,
  type InsideSet,
  type OutsideSet,
  PLAY_HOOK,
  PLAY_INSTANT,
  PLAY_QUERY,
} from './start';
