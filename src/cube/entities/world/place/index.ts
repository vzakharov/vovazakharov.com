/**
 * Rooms as they stand before an eye: walls, floors and ceilings, the pill, the
 * signs with the rooms' names, and what a room offers its furniture. Doorways
 * and doors are `wall`'s; the furniture is `decor`'s.
 */

export {
  arrivedHome,
  arrivedOn,
  lookingOut,
  type WayOut,
  wayOut,
} from './model/arrival';
<<<<<<< HEAD
=======
export { calledAs } from './model/called-as';
export {
  descend,
  DROP,
  type Eastward,
  eyeInFrame,
  offTo,
  type Placed,
  placed,
} from './model/frame';
>>>>>>> origin/main
export { faces } from './model/geometry';
export { firstPortal, hintFacets, hintsSeen } from './model/hint';
export { isLanding, landingsSeen } from './model/landing';
export {
  boardFacets,
  type BoardShape,
  type Hung,
  type HungFlat,
  type SignMount,
} from './model/mount';
export { type Plaque, plaqueQuads, plaquesSeen } from './model/plaque';
export {
  endsOf,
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
export { pastGaps } from './model/wayside';
