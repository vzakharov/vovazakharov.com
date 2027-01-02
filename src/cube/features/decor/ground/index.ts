/**
 * A room's floor by how much room there is about each place of it, furnished as
 * it is, and what of that can be got to. The furniture is `room`'s, and the way
 * from one place to another is that of whoever goes.
 */

export {
  beforeSlants,
  cellMiddle,
  cellOf,
  CELLS,
  cellUnder,
  cleared,
  type Floor,
  type Measured,
  offPillars,
  type WithFloor,
} from './model/floor';
export { groundIn } from './model/ground';
export { type Elbowed, freePlace, reaching } from './model/reach';
