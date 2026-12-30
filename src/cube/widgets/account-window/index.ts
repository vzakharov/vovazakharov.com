/**
 * The window where a player signs in, sees their account and leaves it, and
 * what any screen that asks them to sign in shows: its words, Google's button,
 * that it is all public. What signing in does is `account`'s.
 */

export { type AccountWorded } from './config/account-copy';
export { default as ACCOUNT_COPY } from './config/messages/en.json';
export { AccountDialog } from './ui/account-dialog';
export { GoogleButton } from './ui/google-button';
export { PRIVACY_PATH, PublicLine } from './ui/public-line';
