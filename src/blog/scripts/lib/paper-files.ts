/**
 * A paper's own files, by their paths from its folder under `research/`, which
 * is where it compiles.
 */

/** The file the rest is pulled in from. */
export const PAPER_FILE = 'paper.tex';

/** The packages and colours every plot is drawn with. */
export const PLOT_STYLE = 'plot-style.tex';

/** Where the paper's scripts write its table bodies and plot data. */
export const DATA_DIR = 'generated';

/** The TeX a `\plot{name}` draws. */
export function plotSource(name: string): string {
  return `plots/${name}.tex`;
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

type PaperParts = {
  /** What BibTeX made of the references the paper cites. */
  references: string;
  read: (relativePath: string) => string;
};

/**
 * A paper as one text, the files it pulls in put in place. `\input` names a TeX
 * file and `\rows` a table body the paper's scripts generated.
 */
export function inlinePaper(source: string, parts: PaperParts): string {
  const { references, read } = parts;

  return source.replaceAll(INCLUSION, (_, macro: string, name: string) => {
    if (macro === 'input') return inlinePaper(read(`${name}.tex`), parts);
    if (macro === 'rows') return read(`${DATA_DIR}/${name}.tex`);

    return references;
  });
}

/** The paper's one text as it is served, saying where the rest of it is. */
export function servedPaper(paper: string, folderUrl: string): string {
  return paper.replace(
    /^(?=\\documentclass)/m,
    () =>
      '% `pnpm content:tex` puts this file together from the folder below, which is\n' +
      '% where to edit it, and where the plots, their data and the code are:\n' +
      `% ${folderUrl}\n`,
  );
}
