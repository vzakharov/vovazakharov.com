/**
 * A whole line's track end to end, where its trains stand on it, and how fast
 * they go between. When each is where is `timetable`'s.
 */

export {
  type Moves,
  type Pace,
  paceOf,
  riddenBy,
  riddenTo,
} from './model/pace';
export {
  bendAt,
  crossingAt,
  laying,
  type LineWithStands,
  LONGEST_TRAIN,
  placeIn,
  type Run,
} from './model/run';
