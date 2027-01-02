/**
 * One room of the cube: its place on its floor, the rooms beside it, and where
 * in it a thing is, in room sides from its own north-west corner. What stands
 * in its walls is `wall`'s; the room as drawn, `place`'s.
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
  distinctRooms,
  type Dressed,
  type Floored,
  type InRoomOf,
  isRoom,
  isSameCell,
  parent,
  type Room,
  roomAt,
  roomKey,
  type RoomSide,
  type Sided,
  type Step,
  stepped,
  STEPS,
  straightSteps,
  type Worn,
} from './model/room';
export { roomNumber } from './model/room-number';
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
export {
  isOutside,
  type Jolted,
  type Outside,
  type Tipped,
  type Whereabouts,
} from './model/whereabouts';
export {
  cross3 as cross,
  dot3 as dot,
  scaled as times,
  unit3 as unit,
} from '@/gpu/shared/view';
