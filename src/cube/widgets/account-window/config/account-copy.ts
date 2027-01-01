import type COPY from './messages/en.json';

/** What the account window says. */
type AccountCopy = typeof COPY;

export type WithAccountCopy = { copy: AccountCopy };

export type AccountWorded = { account: AccountCopy };
