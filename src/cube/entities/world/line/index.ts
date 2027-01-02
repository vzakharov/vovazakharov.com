/**
 * Where the metro's lines run on its floor: which region borders carry one, its
 * track and its stations, as though nothing else were there. Which rooms that
 * takes, and the doors onto it, are `metro`'s; a station's name, `chart`'s.
 */

export {
  type Corner,
  type Crossroads,
  isInTown,
  isSameSpot,
  lengthBetween,
  placeOfCorner,
  type Spot,
  squaredBetween,
  stretchesApart,
  TOWN,
  wayBetween,
} from './grid';
export {
  type Bound,
  circledBy,
  crossroadsIn,
  gateBy,
  type Halt,
  haltBy,
  legBy,
  type Line,
  lineNumbered,
  type LineToldOf,
  type Pass,
  stretchBetween,
  THROUGH_LINES,
  type Town,
  townBy,
  type Towns,
  type WholeLine,
  wholeLine,
} from './network';
export {
  bendAt,
  besideRun,
  crossingAt,
  laying,
  type Moves,
  platformAlong,
  type Run,
} from './run';
export {
  besideAt,
  type ByEnd,
  doorsOpen,
  type Headed,
  type Side,
  type SideDice,
  type Timetable,
  timetableOf,
  type TrainAt,
  type Trains,
  trainsAt,
  type WithSideDice,
} from './timetable';
export {
  type Crossing,
  headings,
  type HeadingsAt,
  LONGEST_TRAIN,
  middleOfSpan,
  REGION,
  type Span,
  spansOf,
  TRACK,
  TRACK_BY,
  type Tracked,
  type Tracks,
  tracks,
  type WithTrack,
} from './track';
