/**
 * Rooms as they stand before an eye, on its own floor or another: walls, floors
 * and ceilings, the pill on its shelf, the signs, hints and plaques hung there.
 * With them, which rooms are for sale, where a body arrives, and what a room
 * offers its furniture. Doorways and doors are `wall`'s; the furniture is
 * `decor`'s.
 */

export {
  arrivedHome,
  arrivedOn,
  lookingOut,
  type WayOut,
  wayOut,
} from './model/arrival';
export {
  descend,
  DROP,
  type Eastward,
  eyeInFrame,
  offTo,
  type Placed,
  placed,
} from './model/frame';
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
export {
  closedSides,
  inPlace,
  type InSetting,
  type Setting,
  settingOf,
} from './model/setting';
export { pillOn, type Shelf, shelfOf } from './model/shelf';
export { HOLE_SIDE } from './model/slab';
export { type RolledTraits, traits } from './model/traits';
