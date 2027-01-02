/**
 * The other players and the beings in the rooms, as the server tells of them:
 * where each is from one word to the next, and what is heard of it. How a body
 * looks is `happenings`'; the word itself comes by `link`.
 */

export { beingsHeard, mouthReach, showersNear } from './lib/bodies-near';
export {
  type Bubble,
  bubblesUp,
  type OnScreen,
  overBubble,
  type Talker,
  talkerOf,
  talkersNear,
} from './lib/bubbles';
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
export { reachOf, underfootAt } from './lib/earshot';
export {
  doorsKept,
  nearestAjar,
  pushedOpen,
  widerOf,
} from './lib/pushed-doors';
export { allRidden, type CarriageNow, keepTrack } from './lib/riders';
export {
  type Body,
  bodyOn,
  type Caught,
  caught,
  footfall,
  MOVE_MS,
  onFloor,
  seedOf,
  standing,
  type Track,
  visitorAt,
  type Whoever,
} from './lib/visitors';
export {
  around,
  type Rooms,
  seesPlayers,
  throughSlabs,
  watchedFrom,
} from './lib/watching';
