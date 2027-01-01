/**
 * One Google account's record: the cube key it holds and those it has retired,
 * all as hashes, and whether it is banned. It outlives "Delete my data". What
 * the player has in the world is `ledger`'s.
 */

export { Account, durableAccounts } from './model/durable-account';
