/**
 * An insect worked out rather than painted: its genes, each leg of its flight,
 * the perch it sits on, and where on the screen that puts it and a finger finds
 * it.
 */

export { BEE_RANGES, type BeeGenes, beeGenes } from './model/bee-genes';
export { beeOutline } from './model/bee-outline';
export { PICTOGRAM_SEED } from './model/butterfly-genes';
export { crawl, CRAWL_REACH } from './model/buzz-rest';
export type { Flier } from './model/flier';
export {
  type AtAloft,
  azimuthOf,
  centreOf,
  framedOf,
  panOf,
  type Place,
  type Sited,
} from './model/flight-frame';
export { FLIGHT_HABITS, type Habits } from './model/flight-habits';
export {
  enteringSide,
  entryOf,
  isShown,
  type Onscreen,
  outFirst,
  outOf,
  outOfView,
  outWay,
} from './model/flight-in';
export {
  apartIn,
  apartOf,
  type Departing,
  type Flight,
  isAloft,
  isLeaving,
  type Leg,
  legTo,
  placesSetOff,
} from './model/flight-timing';
export {
  type Insect,
  INSECT_KINDS,
  type InsectKind,
  type InsectSeed,
  type Kinded,
} from './model/insect';
export { insectGenes, wingspan } from './model/insect-genes';
export { LIGHT_STEP } from './model/insect-light';
export {
  bodyTurn,
  carriedFrom,
  drinkDip,
  flyingTurn,
  LANDING,
  landingBob,
  PIVOT_SHARE,
  REST_LEAN,
  type Stay,
  turned,
  type Turns,
  wingBeat,
} from './model/insect-motion';
export { buzzTurn, buzzWing } from './model/insect-outline';
export {
  type Carried,
  flightPoint,
  heading,
  type Path,
  PATH_SHAPES,
} from './model/insect-paths';
export { TURN_RATE } from './model/insect-steering';
export {
  type Destination,
  isSamePerch,
  type Origin,
  type Perch,
  PERCH_KINDS,
  type PerchKind,
  perchName,
  type Placed,
  type Places,
  type ShelterSeat,
  type Side,
  SIDES,
} from './model/perch';
export {
  type Carrying,
  landedAt,
  NO_POLLEN,
  type Pollen,
  POLLEN_MOST,
  pollenAfter,
  specksAt,
} from './model/pollen-load';
export {
  flowerLift,
  flowerLiftAt,
  liftOn,
  type SeatZooms,
} from './ui/flower-lift';
export {
  type Away,
  awayDown,
  awayPlaces,
  entryAloft,
  type InsectAwayLayout,
  leavingAloft,
  legEnd,
  releasedAway,
  seenFor,
  wayOutOf,
} from './ui/insect-away';
export { drawnInsect } from './ui/insect-drawn';
export { drawnAloft, eyeFrameOf, mixD, SEAT_FADE } from './ui/insect-frame';
export { type Seat, seatAloft } from './ui/insect-seat';
export {
  type InsectCamera,
  type InsectScaled,
  insectScaled,
  LEAST_SPANS,
} from './ui/insect-size';
export { tappedInsect, type TapTarget } from './ui/insect-tap';
export { SHY, TAKE_OFF } from './ui/insect-voices';
export { aloftOfLayout, perchDistance, placeOfAloft } from './ui/plane-place';
export {
  butterflyOn,
  WIDEST_SPAN,
  widestOn,
  widestSpanOn,
} from './ui/widest-spans';
