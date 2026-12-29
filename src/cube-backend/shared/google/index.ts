/**
 * Google's word on who is signing in: its tokens, and the account behind one.
 * What Google does not vouch for throws `UnverifiedError`, the caller's fault;
 * no other error is.
 */

export { granted } from './granted';
export { UnverifiedError, verifiedGoogleId } from './verified';
