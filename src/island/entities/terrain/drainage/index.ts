/**
 * How water runs over a world's ground: the cells it drains through, the rivers
 * and their courses, the lakes, and the valleys they cut. Flow is in cubic
 * metres a second. The rivers of one numbered world are `river`'s.
 */

export { carved, floodOf, waterAt } from './model/carve';
export { course, deltaArms, riverWidth, worldBends } from './model/course';
export {
  buildDrainage,
  type Drainage,
  NOWHERE,
  SECONDS_A_YEAR,
  shed,
} from './model/drainage';
export {
  cellAt,
  cellCentre,
  cellCount,
  cellEdge,
  cellGrounds,
  cellPoint,
} from './model/drainage-grid';
export { lakeShown, lakeWaterAt } from './model/lake-water';
export {
  channelDepth,
  type RiverNetwork,
  riverNetwork,
  STATION,
} from './model/network';
export { lakes, type Reach, reaches } from './model/reaches';
export { settled } from './model/settle';
