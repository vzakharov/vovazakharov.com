/**
 * The portals of a floor: which walls hold one, and which other portal each
 * leads to at a moment, or none while it is shut. How many a floor has, and the
 * odds of where they lead, are `maze`'s; going through one, and seeing through
 * it, are `wall`'s.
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
