/**
 * Where the metro's lines run on its floor: which region borders carry one, its
 * track and its stations, as though nothing else were there. Which rooms that
 * takes, and the doors onto it, are `metro`'s.
 */

export { type Spot, squaredBetween, TOWN } from './grid';
export { gateBy, type Town, townBy } from './network';
export {
  type Crossing,
  type Crossroads,
  REGION,
  type Span,
  spansOf,
  TRACK_BY,
  type Tracked,
  type Tracks,
  tracks,
} from './track';
