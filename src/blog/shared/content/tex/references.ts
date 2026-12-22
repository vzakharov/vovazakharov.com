/** No `import 'server-only'`: pure functions, which the tests run outside any bundler. */

import type { Node } from '@unified-latex/unified-latex-types';

import type { Numbered, WithKey } from '@/kernel/shared/typings';

import { argument, isEnvironment, isMacro, texSource } from './tex-ast';
import { typeset } from './typeset';

/** One entry of the reference list BibTeX wrote. */
export type Reference = WithKey &
  Numbered & {
    /** Who a `\citet` names — `Bu et al.`. */
    authors: string;
    body: Node[];
  };

/** `Bu et~al.(2022)Bu, Fang, …` — natbib's label, the short authors before the year. */
const NATBIB_LABEL = /^([^(]*)\(/;

/**
 * The entries of a `thebibliography`, numbered as they stand, which with
 * `unsrtnat` is the order the text cites them in.
 */
export function readReferences(nodes: Node[]): Map<string, Reference> {
  const list = nodes.find((node) => isEnvironment(node, 'thebibliography'));
  const items =
    list !== undefined && isEnvironment(list, 'thebibliography')
      ? list.content.filter((node) => isMacro(node, 'bibitem'))
      : [];

  return new Map(
    items.map((item, index) => {
      const key = texSource(argument(item, 2)).trim();
      const label = texSource(argument(item, 3)).replaceAll(/\s+/g, ' ');

      return [
        key,
        {
          key,
          number: index + 1,
          authors: typeset(NATBIB_LABEL.exec(label)?.[1] ?? label),
          body: argument(item),
        },
      ];
    }),
  );
}

/** Consecutive citations drawn as one range, or a citation on its own. */
type CitedRange = { first: Reference; last: Reference };

/**
 * Citations in order, runs of three or more joined into a range — natbib's
 * `sort&compress`, so the page cites in the numbers the PDF does.
 */
export function citedRanges(cited: Reference[]): CitedRange[] {
  const runs: Reference[][] = [];

  for (const reference of cited.toSorted((a, b) => a.number - b.number)) {
    const run = runs.at(-1);

    if (run?.at(-1)?.number === reference.number - 1) run.push(reference);
    else runs.push([reference]);
  }

  return runs.flatMap((run) => {
    const [first] = run;
    const last = run.at(-1);

    return run.length > 2 && first !== undefined && last !== undefined
      ? [{ first, last }]
      : run.map((reference) => ({ first: reference, last: reference }));
  });
}
