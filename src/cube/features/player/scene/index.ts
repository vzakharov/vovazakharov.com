/**
 * The island as a player goes through it: the scenes that carry the camera, the
 * free walk and swim between them, and the doorway's sill, where outdoor metres
 * (x east, y up, z south) meet the room's own frame.
 */

export { INTRO_STAGE } from './model/intro-stage';
export {
  EYE_OVER_SAND,
  footingAt,
  isAfloat,
  type Land,
  roam,
  type Roamer,
  roamingAt,
} from './model/roam';
export {
  climb,
  GONE_SHOWS,
  LADDER_REACH,
  lookingDown,
  outsideOf,
  shotOf,
  type Stage,
  stepOff,
  waking,
} from './model/scenes';
export {
  isPastSill,
  onSill,
  poseWithin,
  shotWithin,
  whereOf,
} from './model/threshold';
export { cuesBetween, type Shot, shotAt, type Track } from './model/track';
