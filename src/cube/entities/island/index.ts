/**
 * The island the cube hangs over: its ground and sea bed, the sea's edge on it,
 * and where the cube is. In the world frame: metres, x east, y up from the
 * still sea, z south. How it is drawn is `outdoors`'s; the land flown over in
 * the `island` app is another.
 */

export { ISLAND_HEIGHT, islandHeight } from './height';
export {
  CUBE_AT,
  CUBE_BOX,
  DOOR_LADDER,
  DOORWAY_BOX,
  LADDER_ACROSS,
  LADDER_OUT,
  LADDER_UP,
  LADDER_WGSL,
  type Laddered,
  toCube,
  toWorld,
  WAKE_AT,
  WORLD,
} from './land';
export { SHORE_CUSPS } from './sea';
export {
  SHORE_WETNESS,
  shoreClock,
  WATER_LEVEL,
  waterLevel,
  waterLevelAt,
} from './shore';
