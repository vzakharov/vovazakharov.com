/**
 * Where a line's rails run over the floor: eased along the borders that carry
 * it, stretch by stretch. Which borders those are is `network`'s.
 */

export {
  headings,
  type HeadingsAt,
  stretchBetween,
  type WithTrack,
} from './model/headings';
export {
  type Crossing,
  middleOfSpan,
  type Span,
  spansOf,
  type Tracked,
} from './model/spans';
export { REGION, TRACK_BY, type Tracks, tracks } from './model/tracks';
