/**
 * What a map is drawn from: the rooms and walls its player has seen so far, the
 * planted cube's own walls, and the view, which is the place in the middle and
 * the pixels a room's side takes. What a single look takes in is `sight`'s.
 */

export { plantedAtlas } from './api/planted-atlas';
export type { Atlas, Known } from './api/store';
export { floorPlan, floorPlanAmong, type Laying } from './model/floor-plan';
export { placeOf, sideKey } from './model/found';
export {
  centredOn,
  isShown,
  mapEnabled,
  type MapView,
  panned,
  resized,
  sideWithin,
  squareOf,
  wholeFloor,
  zoomed,
} from './model/view';
