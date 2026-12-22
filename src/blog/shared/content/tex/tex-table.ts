/** No `import 'server-only'`: pure functions, which the tests run outside any bundler. */

import type { Environment, Node } from '@unified-latex/unified-latex-types';
import type { Element } from 'hast';

import { argument, isMacro, texSource, trimmed } from './tex-ast';
import { element, inline, type PaperIndex } from './tex-inline';

const ALIGNMENTS: Readonly<Record<string, string>> = {
  l: 'left',
  c: 'center',
  r: 'right',
};

/** Booktabs' rules and spacing, which the page's own table style stands in for. */
const RULES = new Set(['toprule', 'midrule', 'bottomrule', 'addlinespace']);

/** One alignment per column of a `lrr`-shaped specification. */
function columnAlignments(specification: string): string[] {
  return [...specification.matchAll(/[clr]/g)].flatMap(
    ([letter]) => ALIGNMENTS[letter] ?? [],
  );
}

type TableRow = {
  cells: Node[][];
  /** Whether a `\midrule` comes anywhere after it. */
  heading: boolean;
};

function isRule(node: Node): boolean {
  return isMacro(node) && RULES.has(node.content);
}

/** A tabular's content cut at each `\\` into rows and at each `&` into cells. */
function tableRows(nodes: Node[]): TableRow[] {
  const midrule = nodes.findIndex((node) => isMacro(node, 'midrule'));
  const rows: TableRow[] = [];
  let cells: Node[][] = [[]];

  const endRow = (position: number) => {
    const set = cells.map((cell) => trimmed(cell));

    if (set.some((cell) => cell.length > 0)) {
      rows.push({ cells: set, heading: position < midrule });
    }

    cells = [[]];
  };

  for (const [position, node] of nodes.entries()) {
    if (isRule(node)) continue;
    if (isMacro(node, '\\')) endRow(position);
    else if (node.type === 'string' && node.content === '&') cells.push([]);
    else cells.at(-1)?.push(node);
  }

  endRow(nodes.length);

  return rows;
}

function tableCell(
  nodes: Node[],
  tagName: string,
  align: string | undefined,
  index: PaperIndex,
): Element {
  const [only] = nodes;

  if (nodes.length === 1 && isMacro(only, 'multicolumn')) {
    const [spanned] = columnAlignments(texSource(argument(only, 2)));

    return element(
      tagName,
      { colSpan: Number(texSource(argument(only, 3))), align: spanned },
      inline(argument(only), index),
    );
  }

  return element(tagName, { align }, inline(nodes, index));
}

/** A booktabs `tabular` as a table, the rows above its `\midrule` as the head. */
export function table(tabular: Environment, index: PaperIndex): Element {
  const alignments = columnAlignments(texSource(argument(tabular)));
  const rows = tableRows(tabular.content);
  const section = (tagName: string, cellTag: string, heading: boolean) =>
    element(
      tagName,
      {},
      rows
        .filter((row) => row.heading === heading)
        .map(({ cells }) =>
          element(
            'tr',
            {},
            cells.map((cell, column) =>
              tableCell(cell, cellTag, alignments[column], index),
            ),
          ),
        ),
    );

  return element('table', {}, [
    section('thead', 'th', true),
    section('tbody', 'td', false),
  ]);
}
