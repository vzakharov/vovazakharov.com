/**
 * Which borders of a town carry a line, and where along it the stations are,
 * told from the town's own dice and its gates. Where its rails run is
 * `track`'s.
 */

export {
  type Bound,
  type Course,
  coursesFrom,
  crossroadsIn,
  type Halt,
  haltBy,
  type Leg,
  legBy,
  passBeyond,
  type Towns,
} from './model/halts';
export {
  gateBy,
  type Line,
  type Pass,
  THROUGH_LINES,
  type Town,
  townBy,
} from './model/lines';
