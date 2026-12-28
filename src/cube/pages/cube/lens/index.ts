/**
 * The eye a frame is seen by: its view, the room it is reckoned from, how used
 * it is to daylight, how lost in a game, the fire that lights what it sees, and
 * the lens it has outdoors. A floor's own lens is `theme`'s; what moves the eye
 * is `play`'s and `player`'s.
 */

export {
  absorbedAfter,
  absorbedNow,
  absorbedOn,
  type Heed,
  UNABSORBED,
} from './lib/absorption';
export { adapted, lensAdapted } from './lib/adaptation';
export {
  acrossOf,
  FAR,
  forward,
  gazeInCube,
  halfAcrossOf,
  OUTSIDE_FAR,
  seenInWorld,
  seenOutside,
  viewProjection,
} from './lib/camera';
export { FIRST_ROOM, inEyeRoom, poseIn, standsIn } from './lib/eye-room';
export { type Firelit, litFrom } from './lib/firelight';
export { lensOf } from './lib/lit-stage';
export {
  outdoorSources,
  OUTSIDE_LENS,
  type OutsideLens,
  outsideLensSource,
} from './lib/outside-lens';
export {
  createUniforms,
  type HandLit,
  type SeenBy,
  uniformsOf,
} from './lib/uniforms';
