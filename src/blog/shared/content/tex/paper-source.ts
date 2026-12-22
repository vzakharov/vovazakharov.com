import { REPOSITORY_URL } from '@/kernel/shared/config/index.node-safe';

import type { ColorScheme } from '../color-schemes.ts';

/** The delimiter lines of the frontmatter a paper keeps in its opening comments. */
const COMMENTED_FRONTMATTER = /^% ---\n(?:%.*\n)*?% ---\n/;

/**
 * A paper's frontmatter as every other document writes it. LaTeX has no block
 * for metadata, so it sits in the file's first comments; `gray-matter` reads
 * it once the comment signs are off.
 */
export function uncommentFrontmatter(source: string): string {
  const block = COMMENTED_FRONTMATTER.exec(source)?.[0];

  return block === undefined
    ? source
    : block.replaceAll(/^% ?/gm, '') + source.slice(block.length);
}

/**
 * The folder at the repository's root with one directory per paper, named by
 * its slug: everything the paper is written and computed from. `public/` holds
 * what `pnpm content:tex` makes of it.
 */
export const RESEARCH_DIR = 'research';

/** Where a reader finds what a paper was made from. */
export function researchUrl(slug: string): string {
  return `${REPOSITORY_URL}/tree/main/${RESEARCH_DIR}/${slug}`;
}

/**
 * What the page shows for a `\plot{name}`, one drawing per colour scheme, by
 * its path from the served paper.
 */
export function plotRender(
  slug: string,
  name: string,
  scheme: ColorScheme,
): string {
  return `${slug}/${name}.${scheme}.svg`;
}
