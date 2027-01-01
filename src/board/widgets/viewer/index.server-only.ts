/**
 * A board as a page of a site, read-only: its items and the sizes of its
 * pictures read from its files while the site builds, and the files themselves
 * served under the page's address. The board edited live is `pages/board`.
 */

export { hostedBoard } from './hosted/index.server-only.ts';
