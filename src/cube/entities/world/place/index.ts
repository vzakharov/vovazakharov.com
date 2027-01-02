/**
 * Rooms as they stand before an eye: every face of them, the pill, the signs
 * with the rooms' names. Their walls are built by `walling`; what a room offers
 * its furniture is `setting`'s, and the furniture `decor`'s.
 */

export { arrivedHome, arrivedOn, lookingOut, wayOut } from './model/arrival';
export { calledAs } from './model/called-as';
export { faces, type Order } from './model/geometry';
export { firstPortal, hintFacets, hintsSeen } from './model/hint';
export { isLanding, landingsSeen } from './model/landing';
export {
  boardFacets,
  type BoardShape,
  type Hung,
  type HungFlat,
} from './model/mount';
export { type Plaque, plaqueQuads, plaquesSeen } from './model/plaque';
export {
  endsOf,
  isOfLost,
  isSold,
  isViewers,
  lotMount,
  type Lots,
  lotSign,
  type Sign,
  type Signed,
  signFacets,
  type SignKind,
  signPost,
  signsSeen,
  type WithLots,
} from './model/sale';
export { pillOn, type Shelf, shelfOf } from './model/shelf';
export { HOLE_SIDE } from './model/slab';
export { type StationBoard, stationBoardsSeen } from './model/station-board';
export { nearestPlatform, type WayOn } from './model/station-ways';
export { pastGaps } from './model/wayside';
