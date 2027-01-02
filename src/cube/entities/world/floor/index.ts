/**
 * How a floor is laid out before its walls are cut: its regions, the corridors
 * and doorways between them, how many portals it has. Any place is told by
 * itself, however wide the floor. The walls themselves are `maze`'s.
 */

export { type Arm, type Arms, arms, cellsAt, type Edge } from './model/arms';
export { type GridSquare } from './model/bends';
export {
  DEEPEST_FLOOR,
  depthOf,
  type Dice,
  diceOf,
  drawBelow,
  type FixedDice,
  fixedDiceOf,
  mazeNumber,
  type Sown,
  sownSchema,
  type WithBent,
} from './model/dice';
export {
  type Cutter,
  type Doorways,
  doorways,
  isPassable,
  WALL_KINDS,
  type WallKind,
} from './model/doorways';
export { jumpOdds } from './model/jump-odds';
export { CELL_SIDE, type Lenses, lenses, MOST_STRETCH } from './model/lens';
export {
  cornerOf,
  eastOf,
  isOnFloor,
  type Owners,
  owners,
  type Plot,
  plotCellOf,
  roomBy,
  southOf,
  STEPS_ROUND,
} from './model/owners';
export {
  cornerOfTile,
  hasPortals,
  headCount,
  headOf,
  jumpWeight,
  type Listed,
  membersOf,
  type Numbered,
  PORTAL_TILE,
  PORTAL_TILE_LEVEL,
  portalCount,
  PORTALS,
  tileOf,
} from './model/portal-counts';
export {
  assertWall,
  farRoom,
  isOneRegion,
  isSameMazeWall,
  mazeWallKey,
  type Region,
  type Regions,
  regions,
  spotIn,
  spotsApart,
  type Wall,
  wallAt,
  wallBetween,
  wallsFrom,
} from './model/regions';
