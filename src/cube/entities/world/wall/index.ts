/**
 * What stands between one room and the next, and what gets past it: doors,
 * openings, portals, the holes in the floors. How floors are laid out is
 * `maze`'s; where a portal leads, `portal`'s.
 */

export {
  type Address,
  decodeAddress,
  encodeAddress,
  type Hatched,
} from './model/address';
export { type Shut, shutOf } from './model/chart';
export {
  type Ajar,
  doorFrame,
  doorLeaf,
  DOORWAY_CLEAR,
  DOORWAY_DEEP,
  DOORWAY_HEAD,
  type Facing,
  fromOtherSide,
  LEAF_HALF,
  leafLine,
} from './model/door';
export {
  type Doored,
  type Doors,
  doorSides,
  doorwayWall,
  EXIT,
  type Laid,
  mazeDoored,
  type Sides,
  wallsAround,
  withOpen,
} from './model/doorway';
export {
  floorsOf,
  fromHole,
  holeMiddle,
  type HoleOf,
  holeQuarter,
  holesOf,
  type InQuarter,
  type Quarter,
  QUARTERS,
  under,
  type World,
} from './model/hole';
export {
  alongOf,
  OPENINGS,
  type Way,
  wayAcross,
  wayWithin,
} from './model/maze-ways';
export { plant } from './model/plant';
export { planted, plantedWord } from './model/planted';
export {
  type Beyond,
  beyondOf,
  carried,
  farSideOf,
  isBeyond,
  isPortal,
  maintenanceOf,
  pastDoorway,
  roomBeyond,
  wayThrough,
} from './model/portal';
export { doorwayMiddle, portalNear, portalsNear } from './model/portal-near';
export {
  type Restroom,
<<<<<<< HEAD
  restroomRolled,
=======
  restroomIn,
>>>>>>> origin/claude/creatures-roam-xqpryp
  restroomsFrom,
  restroomSomewhere,
} from './model/restroom';
export { RESTROOM_SIGN } from './model/restroom-sign';
export {
  DAY_HOURS,
  NIGHT,
  nightLasting,
  type OfNight,
  type RestroomPace,
  restroomPace,
  restroomTime,
  STIRS_BEFORE,
  whenItSays,
} from './model/restroom-time';
export {
  furnishedRooms,
  opens,
  parent,
  ringsFrom,
  seenFrom,
  type Sight,
  sight,
  slabRooms,
  straightSteps,
  type View,
  withBelow,
} from './model/rooms';
export { eastKind, southKind } from './model/wall-kinds';
export type { Walls } from './model/walls';
