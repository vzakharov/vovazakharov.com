/**
 * What a Google account's record lets its holder do: sign in with a cube key,
 * and delete their data. That the account is theirs is for the caller to have
 * verified; the deleting in the world is `World.forget`'s.
 */

export { admitted, retired, type WithAccounts } from './model/rights';
