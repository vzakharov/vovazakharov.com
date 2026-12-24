import type { Found, Looked } from './search';

/** What the page asks of the search: a room that is none of `passed`, addresses it has opened, within `lastsMs`. */
export type Asked = { passed: readonly string[]; lastsMs: number };

/** What the search answers: how it goes, any number of times, then the room or null, or why it `failed`. */
export type Word =
  | { looked: Looked }
  | { found: Found | null }
  | { failed: string };
