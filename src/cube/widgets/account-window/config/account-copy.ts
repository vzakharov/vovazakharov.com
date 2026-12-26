import type COPY from './messages/en.json';

/** What the account window says. */
export type AccountCopy = typeof COPY;

export type AccountWorded = { account: AccountCopy };
