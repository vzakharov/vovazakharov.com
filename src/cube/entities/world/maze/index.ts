/**
 * How floors are laid out: regions, corridors, doorways, how many portals, and
 * what each room is called. Any place is told by itself, however wide its
 * floor. Which walls take the portals is `portal`'s; doors are `wall`'s.
 */

export { isPassable, type WallKind } from './model/doorways';
export { jumpOdds } from './model/jump-odds';
export { maze, type RolledMaze } from './model/maze';
export { type Arm, cellsAt, type Edge } from './model/maze-arms';
export type { GridSquare } from './model/maze-bends';
export {
  DEEPEST_FLOOR,
  depthOf,
  drawBelow,
  type Sown,
  sownSchema,
} from './model/maze-dice';
export { CELL_SIDE } from './model/maze-lens';
export { cornerOf, STEPS_ROUND } from './model/maze-owners';
export {
  farRoom,
  spotIn,
  type Wall,
  wallAt,
  wallBetween,
  wallsFrom,
} from './model/maze-regions';
export { type Ground, METRO_FLOOR } from './model/metro-rooms';
export {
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
} from './model/portal-counts';
export {
  distinctSquares,
  squareHolding,
  squareKey,
  wallsToTell,
} from './model/told-walls';
