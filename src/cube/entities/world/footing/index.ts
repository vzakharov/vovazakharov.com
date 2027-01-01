/**
 * What there is to stand on in a room: a level floor, a track's bed a metre
 * under it, its edges and steps. How any of it looks is `place`'s.
 */

export {
  betweenSpots,
  type Convex,
  holdsSpot,
  type Segment,
  without,
} from './model/convex';
export {
  BED,
  type Flight,
  flightReach,
  offSide,
  patchBy,
  railsOf,
  STEPS_DOWN,
  STEPS_RUN,
} from './model/flight';
export {
  type Footing,
  footings,
  heightAt,
  isLevel,
  LEVEL_FLOOR,
  PIT_HALF,
} from './model/footing';
