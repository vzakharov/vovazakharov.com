/**
 * A restroom's fittings, the same each time for the same setting, and the one
 * stall a drawing can hang in. Which rooms are restrooms is `world`'s.
 */

export {
  clockHandQuads,
  type PacedRoom,
  type RestroomClock,
  restroomClockIn,
} from './model/clock';
export {
  isInStall,
  pinnedFacets,
  type PinSpot,
  pinSpotIn,
  type RestroomThing,
  restroomThings,
} from './model/restroom';
