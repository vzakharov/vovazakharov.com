/**
 * The view of a board, panned and zoomed: from a point on the screen to one on
 * the board, what fits the screen, and where a line meets the edge of an item.
 */

export {
  centreOf,
  edgePoint,
  fitTo,
  type Rect,
  toWorld,
  union,
  zoomAt,
} from './lib/camera.ts';
