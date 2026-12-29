/**
 * A round being played: laid out from its design, run on one tick at a time
 * with what is held on the panel, and read back as what a machine shows. What
 * comes of a move or a meeting is `law`'s.
 */

export { begin, type Carried, type Tallied } from './model/begin';
export { comeOut } from './model/come-out';
export { BEAT } from './model/drives';
export {
  bodiesSeen,
  foresee,
  isUnderWay,
  type Standing,
  standingOf,
  tailSeen,
} from './model/seen';
export { tick } from './model/tick';
