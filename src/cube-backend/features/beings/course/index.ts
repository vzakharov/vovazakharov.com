/**
 * A being and its way over one floor: what it knows of the place, the rooms and
 * doors it goes through, how fast, and where it is at any moment. Lengths are
 * in room sides; the moment a course starts is in milliseconds since the epoch.
 * Where to go is `mind`'s to decide.
 */

export { isAstray, isCrossed, isWalk, waysOf } from './model/apart';
export {
  brokenOff,
  type Course,
  endOf,
  roomUnder,
  runsFor,
  sampled,
  standing,
} from './model/course';
export { doorsAt } from './model/doors';
export {
  type Amid,
  type Crossing,
  isHomeward,
  isHunting,
  isStill,
  isWary,
  LIFE,
  type Life,
  type Owning,
  type Plan,
  type Ward,
} from './model/life';
export {
  DOUSING,
  FLAILING,
  LUNGE,
  PACE,
  REVENANTS_DOOR,
  SEIZES,
  STANDS_BY,
  STANDS_OVER,
  STIRRED,
  TOUCH,
} from './model/pace';
export {
  firstOf,
  likelyRooms,
  type Passing,
  roomBefore,
  roomsTo,
  route,
} from './model/route';
export {
  sensed,
  type Senses,
  type ShowerIn,
  type WithSenses,
} from './model/senses';
export { closeBy } from './model/sight';
export {
  type AtTempo,
  distance,
  DOOR_MIDDLE,
  type Gait,
  headingTo,
  threaded,
} from './model/thread';
export {
  type Entrance,
  type Met,
  outward,
  stepsFrom,
  wayBack,
  type WayIn,
  waysIn,
  wayToMet,
} from './model/ways-in';
