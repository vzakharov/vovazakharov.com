/**
 * Who is playing on this page: signing in with Google and out, the copy of
 * their things in their own Drive, having it all deleted. What that copy holds
 * is `keeping`'s; what they own in the world, `link` tells.
 */

export {
  beginErase,
  boot,
  cancel,
  confirmErase,
  expire,
  type Held,
  heldNow,
  logOut,
  NOBODY,
  onErased,
  onLeaving,
  playerNow,
  renew,
  signIn,
  type SignInStep,
  startOver,
  subscribe,
} from './model/account';
export { relayGoogle } from './model/google';
export { storage } from './model/stored';
