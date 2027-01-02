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
  type Pass,
  stretchBetween,
  THROUGH_LINES,
  type Town,
  townBy,
  type Towns,
} from './network';
export {
  type Crossing,
  headings,
  type HeadingsAt,
  middleOfSpan,
  REGION,
  type Span,
  spansOf,
  TRACK_BY,
  type Tracked,
  type Tracks,
  tracks,
  type WithTrack,
} from './track';
