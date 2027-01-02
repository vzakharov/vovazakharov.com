/**
 * What the operator may have done to a drawing on a restroom's wall, and the
 * token that says so, good once and for minutes. Doing it is
 * `widgets/world`'s; how tokens are signed is `crypto`'s.
 */

export {
  type Brought,
  signedTending,
  TEND_REFUSALS,
  type Tending,
  tendingIn,
  tendingSchema,
  type TendRefusal,
} from './tending';
