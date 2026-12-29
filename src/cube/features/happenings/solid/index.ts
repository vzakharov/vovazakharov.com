/**
 * What moving things are built from: boxes, bars, panels and steam, turned any
 * way, and a room's four sides to set them by. In the room's frame, in room
 * sides. Furniture is built with `decor`'s `tools`, in metres.
 */

export {
  facing,
  inLane,
  inset,
  next,
  onSide,
  openSides,
  shutCorners,
  shutSides,
  type Side,
  SIDE_FRAMES,
  sideAt,
  SIDES,
  spot,
} from './lib/side';
export {
  about,
  bar,
  block,
  distance,
  heading,
  type Made,
  panel,
  tilted,
  type Turn,
  turned,
  yawTo,
} from './lib/solid';
export { puff, wisps } from './model/steam';
