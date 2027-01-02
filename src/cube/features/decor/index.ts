/**
 * What a room is furnished with, the same for everyone who comes: furniture,
 * arcade cabinets, a restroom's fittings and clock, cameras, and what lies
 * there to be found. What comes into a room or sounds in it is `happenings`.
 */

export {
  COMING_ON_NUMBERS,
  COMING_ON_SPEED,
  EVERYWHERE,
  onAt,
} from './cabinet';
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
  type WithFloor,
} from './ground';
export { SLANT_LONG } from './place';
export {
  arrivedInStall,
  type Basin,
  clockHandQuads,
  type Fitted,
  fittedIn,
  isInStall,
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
  cctvQuads,
  cctvsIn,
  equipped,
  findIn,
  frontedIn,
  furnish,
  lyingIn,
  penLyingIn,
  sunBlockers,
  type Welcome,
  welcomeIn,
} from './room';
