/**
 * Every board as a page of the site, read-only: its items and the sizes of its
 * pictures read from its files while the site builds, and the files themselves
 * served under the page's address. Which boards there are is `filing`'s.
 */

export {
  BoardPage,
  boardParams,
  fileParams,
  generateMetadata,
  GET,
  viewport,
} from './hosted/index.server-only.ts';
