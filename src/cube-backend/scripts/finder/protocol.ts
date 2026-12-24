import type { Fit, Looked } from './search';

/** What the page asks of the search: rooms that are none of `passed`, by key, within `lastsMs`. */
export type Asked = { passed: readonly string[]; lastsMs: number };

/** What the search answers: how it goes, any number of times, then the rooms it `found`, or why it `failed`. */
export type Word =
  | { looked: Looked }
  | { found: readonly Fit[] }
  | { failed: string };
