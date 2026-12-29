/**
 * The engine that plays any design, knowing nothing of a game but what its
 * design says: a round begun, run on tick by tick, copied, and weighed for how
 * well it goes. A whole game, act after act and through its doors, is `act`'s.
 */

export { holdsOf } from './law';
export {
  BEAT,
  begin,
  bodiesSeen,
  type Carried,
  comeOut,
  foresee,
  isUnderWay,
  type Standing,
  standingOf,
  tailSeen,
  type Tallied,
  tick,
} from './play';
export {
  blankWorld,
  copyWorld,
  type Game,
  gameOf,
  type Happening,
  HAPPENINGS,
  isSolid,
  PAD,
  STICKS,
  type Tell,
  TELL_NOBODY,
  type WithGame,
  type World,
} from './world';
export { worthOf } from './worth';
