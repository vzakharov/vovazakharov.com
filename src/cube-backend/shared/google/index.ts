/**
 * Google's word on who is signing in: tokens for a code or a refresh token, and
 * the account behind an access token, if it was issued to the cube. What Google
 * does not vouch for throws `UnverifiedError`, the caller's fault; no other
 * error is.
 */

export { granted } from './granted';
export { UnverifiedError, verifiedGoogleId } from './verified';
