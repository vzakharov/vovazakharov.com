/**
 * One room of the cube: its place on its floor, its number, the rooms beside it
 * and those joined to it, where in it a body or a thing is, and the flat faces
 * things are built of. The room's frame starts at the north-west corner of its
 * floor. What stands in its walls is `wall`'s; the room as it is drawn,
 * `place`'s.
 */

export type {
  EyeRaised,
  Gazing,
  GroundPose,
  Heading,
  InRoom,
  Located,
  Lying,
  Pose,
  Posed,
  Spotted,
  Standing,
  Stationed,
  ThingAt,
  WallMounted,
} from './model/pose';
export {
  blended,
  box,
  face,
  type Facet,
  facet,
  forward,
  minus,
  plus,
  type Quad,
  squared,
  type Stuff,
  UP,
  type WithQuads,
} from './model/quad';
export {
  type Cell,
  cellsFrom,
  type Floored,
  type InRoomOf,
  isRoom,
  isSameCell,
  type Room,
  roomAt,
  roomKey,
  type Sided,
  type Step,
  stepped,
  STEPS,
} from './model/room';
export { calledAs, roomNumber } from './model/room-number';
export {
  type Joined,
  joinedTo,
  type Suite,
  suiteOf,
  suitesOf,
} from './model/suite';
export {
  type DoorWall,
  type EastOrSouth,
  isInnerWall,
  isSameWall,
  leaning,
  solid,
  wallAcross,
  wallFrame,
} from './model/wall-frame';
export { isOutside, type Outside, type Whereabouts } from './model/whereabouts';
