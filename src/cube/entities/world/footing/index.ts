/**
 * What there is to stand on in a room: a level floor, a track's bed a metre
 * under it, its edges and steps. How any of it looks is `place`'s.
 */

export { stripAlong } from './model/brink';
export {
  betweenSpots,
  type Convex,
  convexSides,
  isInReach,
  linesOutside,
  type Segment,
  without,
} from './model/convex';
export {
  BED,
  type BySide,
  type Flight,
  flightReach,
  landingAlong,
  offSide,
  patchBy,
  railsOf,
} from './model/flight';
export {
  type Built,
  type Footing,
  heightAt,
  isLevel,
  isPlain,
  isSunk,
  LEVEL_FLOOR,
  mazeBuilt,
  type WithFooting,
} from './model/footing';
export {
  groundAt,
  type Grounded,
  isOnBed,
  isOnSleepers,
  underfootOf,
} from './model/underfoot';
