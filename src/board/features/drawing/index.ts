/**
 * How an item is seen, whoever draws it: each a little crooked, and always the
 * same way for the same id; the links in its words, who wrote it, and the words
 * a search finds it by. Where the board is looked at from is `camera`'s.
 */

export { authorLabel } from './lib/author.ts';
export { freshIds, matching, type Searched, stepped } from './lib/find.ts';
export {
  type Drawn,
  handStroke,
  isTaped,
  tiltOf,
  weightOf,
} from './lib/hand.ts';
export { linkRuns } from './lib/links.ts';
