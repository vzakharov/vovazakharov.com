/**
 * One Google account's record: the cube key it holds and those it has retired,
 * all as hashes, and whether it is banned. It outlives "Delete my data". What
 * the player has in the world is `ledger`'s, and `google` says whose account it
 * is.
 */

export { type AskAccount } from './model/command';
export { Account, durableAccounts } from './model/durable-account';
