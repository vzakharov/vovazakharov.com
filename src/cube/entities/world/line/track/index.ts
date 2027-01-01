/**
 * Where a line's rails run over the floor: eased along the borders that carry
 * it, stretch by stretch. Which borders those are is `network`'s.
 */

export { type Crossing, type Span, spansOf, type Tracked } from './model/spans';
export {
  type Crossroads,
  REGION,
  TRACK_BY,
  type Tracks,
  tracks,
} from './model/tracks';
