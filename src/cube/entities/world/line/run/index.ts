/**
 * A whole line's track end to end, where its trains stand on it, and how fast
 * they go between. When each is where is `timetable`'s.
 */

export {
  type Moves,
  riddenBy,
  riddenTo,
  type Ride,
  rideOf,
} from './model/ride';
export {
  bendAt,
  besideRun,
  crossingAt,
  laying,
  type LineWithStands,
  placeIn,
  platformAlong,
  type Run,
} from './model/run';
