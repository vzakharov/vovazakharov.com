/**
 * The other players and the beings in the rooms, as the server tells of them:
 * where each is from one word to the next, what is heard of it and from how
 * far, the doors a being throws open, a death by one. How a body looks is
 * `happenings`'; the server's word itself comes by `link`.
 */

export { beingsHeard, showersNear } from './lib/bodies-near';
export {
  clearedFor,
  type DeathScene,
  DYING,
  dyingAt,
  dyingEye,
  eyeOf,
  killerOf,
  stagedDeath,
} from './lib/dying';
export { reachOf } from './lib/earshot';
export { doorsKept, pushedOpen, widerOf } from './lib/pushed-doors';
export {
  type Body,
  bodyOn,
  type Caught,
  caught,
  footfall,
  keepTrack,
  MOVE_MS,
  onFloor,
  standing,
  type Track,
  visitorAt,
  type Whoever,
} from './lib/visitors';
export {
  type Rooms,
  seesPlayers,
  throughSlabs,
  watchedFrom,
} from './lib/watching';
