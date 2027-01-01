/**
 * A board as a page of a site, read-only: its items and the sizes of its
 * pictures read from its files while the site builds, and the files themselves
 * served under the page's address. Which boards, and where, is the router's.
 */

export { hostedBoard } from './hosted/index.server-only.ts';
