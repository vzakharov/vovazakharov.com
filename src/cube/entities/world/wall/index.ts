/**
 * What stands between one room and the next, and what gets past it: doors,
 * openings, portals and the holes in the floors, the ways a body goes and the
 * rooms an eye sees. The planted world, its restrooms and the address of a
 * place in it are here too. How floors are laid out is `maze`'s; where a portal
 * leads, `portal`'s.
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
  restroomPlate,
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
export { type Restroom, restroomBy, restroomsOf } from './model/restroom';
export {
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
