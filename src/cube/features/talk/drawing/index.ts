/**
 * How talk looks, on a page of its own: what somebody was told to say, by the
 * moment, as ink along a line and as the bubble the line fills. Where in the
 * cube that page stands is `bubble`'s.
 */

export {
  type Aside,
  type Board,
  type Bubble,
  bubbleAt,
  type Corners,
  middleAt,
  OUTLINE,
} from './model/bubble';
export { straight } from './model/line';
export type { Inkline, Spot, Stroke } from './model/page';
export {
  lastOf,
  momentOf,
  type Press,
  releasedAt,
  type Talk,
  talkAfter,
} from './model/press';
export type { Scrap } from './model/scraps';
export { unrolled } from './model/unrolled';
