/**
 * The metro's trains as they are drawn and ridden: how their carriages are
 * built and lit, which of them an eye has before it, and a walk on and off
 * them. Drawing them is `painter`'s; where they go is the world's.
 */

export { type WalkAboard, walkAboard } from './aboard';
export { COACH_LAYOUT, type FaceCounts, packed } from './carriages';
export {
  carriageAt,
  carriageNamed,
  type HalfSeen,
  type Ride,
  rideOf,
  type TrainSeen,
  trainsNear,
  underfootIn,
  type WithTrains,
  wordOfLook,
} from './running';
