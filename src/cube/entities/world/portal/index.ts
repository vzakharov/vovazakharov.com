/**
 * The portals of a floor: which walls hold one, and which other portal each
 * leads to at a moment, or none while it is shut. How many a floor has is
 * `floor`'s; going and seeing through one are `wall`'s.
 */

export {
  familyOf,
  type Portal,
  portalAt,
  portalLaw,
  portalNumbered,
  portalsOf,
  portalTarget,
  shutUntil,
  squaresLedTo,
} from './model/portals';
