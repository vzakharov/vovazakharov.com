/**
 * The window where a player signs in, sees their account and leaves it, and
 * the words and the button any other screen asks them to sign in with. What
 * signing in does is `account`'s.
 */

export { type AccountWorded } from './config/account-copy';
export { default as ACCOUNT_COPY } from './config/messages/en.json';
export { AccountDialog } from './ui/account-dialog';
export { GoogleButton } from './ui/google-button';
export { PRIVACY_PATH, PublicLine } from './ui/public-line';
