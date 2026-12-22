/**
 * No `import 'server-only'`: pure functions over a paper's text, which
 * `pnpm content:tex` and the tests run outside any bundler.
 */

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

// Every path below is relative to the paper's own directory, which holds
// `<slug>.tex` and, beside it, `<slug>/` with everything the paper is built from.

/** Where a paper's own scripts and `pnpm content:tex` write. */
export function generatedDir(slug: string): string {
  return `${slug}/generated`;
}

/** BibTeX's rendering of the references the paper cites. */
export function bibliographyFile(slug: string): string {
  return `${generatedDir(slug)}/${slug}.bbl`;
}

/** The TeX a `\plot{name}` draws. */
export function plotSource(slug: string, name: string): string {
  return `${slug}/plots/${name}.tex`;
}

/** What the page shows for a `\plot{name}`: one drawing per colour scheme. */
export function plotRender(
  slug: string,
  name: string,
  scheme: ColorScheme,
): string {
  return `${generatedDir(slug)}/${name}.${scheme}.svg`;
}

/** The names a paper's `\plot{…}`s draw, each once. */
export function plotNames(paper: string): string[] {
  return [
    ...new Set(
      [...paper.matchAll(/\\plot{([^#}]*)}/g)].map(([, name = '']) => name),
    ),
  ];
}

/** `\input{…}`, `\rows{…}` and `\bibliography{…}` — what pulls in another file. */
const INCLUSION = /\\(input|rows|bibliography){([^#}]*)}/g;

/**
 * A paper as one text, the files it pulls in put in place. `\input` names a TeX
 * file, `\rows` a table body the paper's scripts generated, and `\bibliography`
 * stands for what BibTeX made of it.
 */
export function inlinePaper(
  source: string,
  slug: string,
  read: (relativePath: string) => string,
): string {
  return source.replaceAll(INCLUSION, (_, macro: string, name: string) => {
    if (macro === 'input') return inlinePaper(read(`${name}.tex`), slug, read);
    if (macro === 'rows') return read(`${generatedDir(slug)}/${name}.tex`);

    return read(bibliographyFile(slug));
  });
}
