<<<<<<< HEAD
export {
  clockHandQuads,
  isInStall,
  pinnedFacets,
  type PinSpot,
  pinSpotIn,
  type RestroomClock,
  restroomClockIn,
} from './restroom';
=======
/**
 * What a room is furnished with, the same for everyone who comes: furniture,
 * arcade cabinets, a restroom's fittings, cameras, and what lies there to be
 * found. What moves or sounds in a room by itself is `happenings`.
 */

export { isInStall, pinnedFacets, type PinSpot, pinSpotIn } from './restroom';
>>>>>>> origin/main
export {
  type Cabinet,
  type Cctv,
  cctvEye,
  cctvOver,
  cctvQuads,
  cctvsIn,
  equipped,
  findIn,
  furnish,
  lyingIn,
  penLyingIn,
  sunBlockers,
  type Welcome,
  welcomeIn,
} from './room';
