/**
 * What only who holds a secret can make: a hash of a few parts under it, and
 * claims signed with it. A label goes into each, so one made for one use is no
 * good for another. The token players carry is `session`'s.
 */

export { isKeyed, keyed } from './keyed';
export { claimsIn, signed } from './signed';
export { tellingOf } from './telling';
