/**
 * What a room is furnished with, the same for everyone who comes: furniture,
 * arcade cabinets, a restroom's fittings and clock, cameras, and what lies
 * there to be found. What comes into a room or sounds in it is `happenings`.
 */

export {
  beforeSlants,
  cellMiddle,
  cellOf,
  CELLS,
  cellUnder,
  cleared,
  type Elbowed,
  type Floor,
  freePlace,
  groundIn,
  type Measured,
  offPillars,
  reaching,
} from './ground';
export { SLANT_LONG } from './place';
export {
  arrivedInStall,
  type Basin,
  clockHandQuads,
  type Fitted,
  fittedIn,
  isInStall,
  type PacedRoom,
  pinnedFacets,
  type PinSpot,
  pinSpotIn,
  type RestroomClock,
  restroomClockIn,
} from './restroom';
export {
  type Cabinet,
  type Cctv,
  cctvEye,
  cctvOver,
  cctvOverPlatform,
  cctvQuads,
  cctvsIn,
  cctvsOverPlatforms,
  equipped,
  findIn,
  furnish,
  lyingIn,
  penLyingIn,
  sunBlockers,
  type Welcome,
  welcomeIn,
} from './room';
