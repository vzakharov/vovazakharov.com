/**
 * A round: laid out from its design, what comes into it and what is carried out
 * of it, and read back as what a machine shows. Running it on is `play`'s.
 */

export { closeIn } from './model/arena';
export { begin, type Carried, comeIn, type Tallied } from './model/begin';
export { comeOut } from './model/come-out';
export {
  bodiesSeen,
  foresee,
  isUnderWay,
  type Standing,
  standingOf,
  tailSeen,
} from './model/seen';
