/**
 * Talk as writing: each sign's shape, the line signs are written along, and the
 * presses of the key by the moment. What ink there is of it at a moment is
 * `drawing`'s.
 */

export {
  BUBBLE,
  LAST_TURN,
  type Line,
  rimAt,
  rimUnder,
  type Spiral,
  spiralled,
  straight,
} from './model/line';
export type { Inkline, Spot, Stroke } from './model/page';
export {
  lastOf,
  momentOf,
  type Press,
  releasedAt,
  type Talk,
  talkAfter,
} from './model/press';
export {
  EM,
  isRest,
  isStop,
  type Shape,
  shapeOf,
  SPACED,
  stopOf,
  traceOf,
} from './model/shape';
