<<<<<<< HEAD
export { keyed } from './keyed';
export { claimsIn, signed } from './signed';
=======
/**
 * What only the Worker can make: a hash of a few parts under its secret, made
 * and checked. A label goes into each, so one made for one use is no good for
 * another. The token players carry is `session`'s.
 */

export { isKeyed, keyed } from './keyed';
>>>>>>> origin/main
