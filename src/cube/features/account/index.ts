/**
 * Who is playing on this page: signing in with Google, the copy of their things
 * in their own Drive, signing out, and having it all deleted. What that copy
 * holds, the map they have seen and their switches, is `keeping`'s; what they
 * own in the world, `link` tells.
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
  playerNow,
  renew,
  signIn,
  type SignInStep,
  startOver,
  subscribe,
} from './model/account';
export { relayGoogle } from './model/google';
export { storage } from './model/stored';
