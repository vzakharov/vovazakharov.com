/**
 * Where the metro's lines run on its floor: which region borders carry one, its
 * track and its stations, as though nothing else were there. Which rooms that
 * takes, and the doors onto it, are `metro`'s.
 */

export { TOWN } from './model/lattice';
export { gateBy, type Town, townBy } from './model/lines';
export { type Crossing, type Span, spansOf } from './model/spans';
export { type Spot, squaredBetween } from './model/spots';
export {
  type Crossroads,
  REGION,
  TRACK_BY,
  type Tracks,
  tracks,
} from './model/tracks';
