/**
 * The metro's trains as an eye has them at an instant: where each half of a
 * carriage is, and the light it throws. How a carriage is built is
 * `carriages`'; drawing it is `painter`'s; where trains go is the world's.
 */

export type { HalfSeen, TrainSeen, WithTrains } from './lib/train-seen';
export { coachesNear } from './ui/coaches-near';
export { wordOfLook } from './ui/fittings';
export {
  carriageAt,
  carriageNamed,
  floorIn,
  type Ride,
  rideOf,
  strideIn,
  swayAt,
  underfootIn,
  type WithService,
} from './ui/ride';
export { trainsNear } from './ui/trains-near';
