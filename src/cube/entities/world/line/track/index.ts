/**
 * Where a line's rails run over the floor: eased along the borders that carry
 * it, stretch by stretch. Which borders those are is `network`'s.
 */

export { headings, type HeadingsAt, type WithTrack } from './model/headings';
export { crossedBy } from './model/points';
export {
  type Crossing,
  middleOfSpan,
  type Span,
  spansOf,
  type Tracked,
} from './model/spans';
export { LONGEST_TRAIN, TRACK_BY } from './model/standing';
export { REGION, TRACK, type Track, type Tracks, tracks } from './model/tracks';
