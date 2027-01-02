/**
 * Which borders of a town carry a line, and where along it the stations are,
 * told from the town's own dice and its gates. Where its rails run is
 * `track`'s.
 */

export {
  type Bound,
  circledBy,
  type Course,
  coursesFrom,
  endsOf,
} from './model/courses';
export {
  crossroadsIn,
  type Halt,
  haltBy,
  type Leg,
  legBy,
  passBeyond,
  type Towns,
} from './model/halts';
export type { Line } from './model/line';
export {
  gateBy,
  type Pass,
  THROUGH_LINES,
  type Town,
  townBy,
} from './model/lines';
export {
  type FloorBorder,
  lineNumbered,
  type LineToldOf,
  stretchBetween,
  type WholeLine,
  wholeLine,
} from './model/whole';
