/**
 * Where in a room a thing may stand or hang, what must stay clear for walking,
 * and how a thing is set against a wall. In the room's frame, in room sides;
 * walls go 0 east, 1 south, 2 west, 3 north, then slanted ones by their corner.
 */

export {
  againstWall,
  carriedQuads,
  FIRST_SLANT,
  type Mapping,
  moved,
  SLANT_LONG,
  unhidden,
  yawed,
} from './lib/carry';
export {
  type Bounds,
  boundsOf,
  boxed,
  column,
  crowds,
  hangs,
  isClear,
  overlap,
  turnedBounds,
  within,
} from './model/bounds';
export {
  clearZones,
  HUNG,
  INSIDE,
  type RoomSide,
  WALKWAY,
  waysIn,
} from './model/clear';
