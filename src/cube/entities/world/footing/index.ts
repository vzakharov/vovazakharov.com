/**
 * What there is to stand on in a room: a level floor, a track's bed a metre
 * under it, its edges and steps. How any of it looks is `place`'s.
 */

export {
  betweenSpots,
  type Convex,
  convexSides,
  holdsSpot,
  type Segment,
  without,
} from './model/convex';
export {
  BED,
  type BySide,
  type Flight,
  flightReach,
  offSide,
  patchBy,
  railsOf,
  STEPS_DOWN,
  STEPS_RUN,
} from './model/flight';
export {
  type Built,
  type Footing,
  footings,
  heightAt,
  isLevel,
  isSunk,
  LEVEL_FLOOR,
  mazeBuilt,
  stripAlong,
} from './model/footing';
export { groundAt, type Grounded, underfootOf } from './model/underfoot';
