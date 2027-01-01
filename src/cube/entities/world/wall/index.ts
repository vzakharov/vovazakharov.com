/**
 * What stands between one room and the next, slanted or straight, and what gets
 * past it: doors, openings, portals, the holes in the floors. How floors are
 * laid out is `maze`'s; where a portal leads, `portal`'s.
 */

export {
  type Address,
  decodeAddress,
  encodeAddress,
  type Hatched,
} from './model/address';
export { type Gap, gapsOf } from './model/areas';
export { boughtFirst, type TurnOf, turnsIn } from './model/bought-first';
export { type Shut, shutOf } from './model/chart';
export {
  beforeSlant,
  type Corner,
  CORNER_AT,
  cornerPoint,
  CORNERS,
  type Cut,
  cutOn,
  cutPast,
  type Half,
  halfAt,
  HALVES,
  isAcross,
  isPast,
  offSlant,
  onItsFloor,
  outOfWalls,
  roomsBeside,
  SIDE_MIDDLE,
  type Slanted,
  slantLine,
  type Slants,
  standsOn,
  STRAIGHT,
  throughCorners,
  turnedCorner,
  type WithCorner,
} from './model/corner';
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
  fromHole,
  holeMiddle,
  type HoleOf,
  holeQuarter,
  holesOf,
  type InQuarter,
  type Quarter,
  quarterAt,
  QUARTERS,
  under,
} from './model/hole';
export { type Joined, joinedTo } from './model/joined';
export {
  alongOf,
  OPENINGS,
  type Way,
  wayAcross,
  wayWithin,
} from './model/maze-ways';
export {
  type Night,
  nightAt,
  nightsFrom,
  type Showing,
  showingAt,
  wakingAt,
} from './model/nights';
export { pastWall, sightBeyond } from './model/past-portal';
export { plant } from './model/plant';
export { planted, plantedWord } from './model/planted';
export {
  type Beyond,
  beyondOf,
  carried,
  farSideOf,
  isPortal,
  maintenanceOf,
  roomBeyond,
  wayThrough,
} from './model/portal';
export { doorwayMiddle, portalNear, portalsNear } from './model/portal-near';
export {
  type Restroom,
  restroomIn,
  restroomRolled,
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
export { SLANTS_TOLD_BY } from './model/slant';
export { type Suite, suiteOf, suitesOf } from './model/suite';
export { eastKind, southKind } from './model/wall-kinds';
export { opens, type Walls } from './model/walls';
export { floorsOf, type World } from './model/world';
