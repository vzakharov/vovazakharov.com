/**
 * A LaTeX paper as the tree a markdown document compiles to, so one page
 * serves both.
 *
 * No `import 'server-only'`: pure functions, which the tests run outside any
 * bundler.
 */

import type { Environment, Node } from '@unified-latex/unified-latex-types';
import type { Element, ElementContent, Root } from 'hast';

import type { Titled } from '@/kernel/shared/typings';

import type { Slugged } from '../collections';
import { DIAGRAM_CLASS, schemeImages } from '../color-schemes';
import { hastText } from '../hast-text';
import { plotRender } from './paper-source';
import { readReferences, type Reference } from './references';
import {
  argument,
  environmentName,
  findName,
  isBlank,
  isEnvironment,
  isMacro,
  parseTex,
  texSource,
} from './tex-ast';
import {
  anchor,
  element,
  inline,
  math,
  type PaperIndex,
  referenceAnchor,
  text,
  unknownTex,
} from './tex-inline';
import { table } from './tex-table';

type Paper = Titled & { tree: Root };

/** What a float is called before its number, by its environment. */
const FLOATS = { table: 'Table', figure: 'Figure' } as const;

type FloatKind = keyof typeof FLOATS;

const FLOAT_KINDS = ['table', 'figure'] as const satisfies FloatKind[];

/** The tag each sectioning macro's text is set in, the page's `h1` being the title. */
const HEADINGS: Readonly<Record<string, string>> = {
  section: 'h2',
  subsection: 'h3',
};

/** Macros that lay the PDF out and set nothing themselves. */
const LAYOUT = new Set([
  'maketitle',
  'bibliographystyle',
  'setlength',
  'small',
  'label',
]);

/** Each label's number, counted per kind of float in the order they stand. */
function floatNumbers(nodes: Node[]): Map<string, number> {
  return new Map(
    FLOAT_KINDS.flatMap((kind) =>
      nodes
        .filter((node) => isEnvironment(node, kind))
        .flatMap(({ content }, position) => {
          const label = findName(content, 'label');

          return label === undefined ? [] : [[label, position + 1] as const];
        }),
    ),
  );
}

function required(value: string | undefined, what: string): string {
  if (value === undefined || value === '') {
    throw new Error(`A figure or table has no ${what}.`);
  }

  return value;
}

type FloatContext = Slugged & { index: PaperIndex };

/** What a reader looks things up in rather than reads. */
export const REFERENCES_CLASS = 'content-references';

/** A float is read by field, so reject content no field would pick up. */
function checkFloat(content: Node[], kind: FloatKind): void {
  const fields = new Set(['label', 'caption']);

  if (kind === 'figure') {
    fields.add('plot');
    fields.add('alttext');
  } else fields.add('tabular');

  for (const node of content) {
    if (isBlank(node)) continue;
    if (isMacro(node)) {
      if (
        ['centering', 'small', 'footnotesize', 'setlength'].includes(
          node.content,
        )
      )
        continue;
      if (node.content !== 'tabular' && fields.delete(node.content)) continue;
    }
    if (isEnvironment(node, 'tabular') && fields.delete('tabular')) continue;

    throw new Error(
      `Unexpected or repeated content in a ${kind}: ${texSource(node)}`,
    );
  }
}

function float(
  { content }: Environment,
  kind: FloatKind,
  { index, slug }: FloatContext,
): Element {
  checkFloat(content, kind);
  const label = required(findName(content, 'label'), '`\\label`');
  const caption = content.find((node) => isMacro(node, 'caption'));
  const heading = `${FLOATS[kind]} ${index.numbers.get(label)}: `;
  const figcaption = element('figcaption', {}, [
    element('strong', {}, [text(heading)]),
    ...(caption === undefined ? [] : inline(argument(caption), index)),
  ]);
  const id = anchor(label);

  if (kind === 'table') {
    const tabular = content.find((node) => isEnvironment(node, 'tabular'));

    if (tabular === undefined) {
      throw new Error(`The table \`${label}\` has no \`tabular\`.`);
    }

    return element('figure', { id }, [figcaption, table(tabular, index)]);
  }

  const plot = required(findName(content, 'plot'), '`\\plot`');
  const alt = required(findName(content, 'alttext'), '`\\alttext`');

  return element('figure', { id, className: [DIAGRAM_CLASS] }, [
    ...schemeImages((scheme) => `./${plotRender(slug, plot, scheme)}`, alt),
    figcaption,
  ]);
}

function referenceList(references: Iterable<Reference>, index: PaperIndex) {
  return [
    element('h2', {}, [text('References')]),
    element(
      'ol',
      { className: [REFERENCES_CLASS] },
      [...references].map(({ key, body }) =>
        element(
          'li',
          { id: referenceAnchor(key) },
          trimText(inline(body, index)),
        ),
      ),
    ),
  ];
}

/** Everything between two block-level nodes is one paragraph. */
function blocks(nodes: Node[], context: FloatContext): ElementContent[] {
  const { index } = context;
  const set: ElementContent[] = [];
  let lead: ElementContent[] = [];
  let line: Node[] = [];

  const flush = () => {
    if (lead.length > 0 || !line.every((node) => isBlank(node))) {
      set.push(element('p', {}, [...lead, ...trimText(inline(line, index))]));
    }

    lead = [];
    line = [];
  };
  const place = (...children: ElementContent[]) => {
    flush();
    set.push(...children);
  };

  for (const node of nodes) {
    if (node.type === 'parbreak') flush();
    else if (isMacro(node)) {
      const heading = HEADINGS[node.content];

      if (heading !== undefined) {
        place(element(heading, {}, inline(argument(node), index)));
      } else if (node.content === 'paragraph') {
        flush();
        lead = [
          element('strong', {}, inline(argument(node), index)),
          text(' '),
        ];
      } else if (!LAYOUT.has(node.content)) line.push(node);
    } else if (node.type === 'environment' || node.type === 'mathenv') {
      place(...environment(node, context));
    } else line.push(node);
  }

  flush();

  return set;
}

/** Text at a block's edges without the space its source had there. */
function trimText(children: ElementContent[]): ElementContent[] {
  return children.flatMap((child, position): ElementContent[] => {
    if (child.type !== 'text') return [child];

    const start = position === 0 ? child.value.trimStart() : child.value;
    const value = position === children.length - 1 ? start.trimEnd() : start;

    return value === '' ? [] : [{ ...child, value }];
  });
}

function listItem(content: Node[], context: FloatContext): Element {
  const inner = blocks(content, context);
  const [only] = inner;

  // One paragraph is the item's own text, as a tight markdown list has it.
  return element(
    'li',
    {},
    inner.length === 1 && only?.type === 'element' && only.tagName === 'p'
      ? only.children
      : inner,
  );
}

function environment(
  node: Environment,
  context: FloatContext,
): ElementContent[] {
  const name = environmentName(node);

  switch (name) {
    case 'abstract': {
      return [
        element('h2', {}, [text('Abstract')]),
        ...blocks(node.content, context),
      ];
    }
    case 'itemize':
    case 'enumerate': {
      const items = node.content.filter((item) => isMacro(item, 'item'));

      return [
        element(
          name === 'itemize' ? 'ul' : 'ol',
          {},
          items.map((item) => listItem(argument(item), context)),
        ),
      ];
    }
    case 'equation': {
      return [
        element('div', { className: ['content-equation'] }, [
          math(node.content, true),
        ]),
      ];
    }
    case 'table':
    case 'figure': {
      return [float(node, name, context)];
    }
    case 'thebibliography': {
      return referenceList(context.index.references.values(), context.index);
    }
    default: {
      throw unknownTex('environment', name);
    }
  }
}

const BODY = /\\begin{document}([\S\s]*?)\\end{document}/;

/** The title the preamble states, its forced line breaks read as spaces. */
function paperTitle(preamble: string): string {
  const title = parseTex(preamble).find((node) => isMacro(node, 'title'));
  const nothing = { references: new Map(), numbers: new Map() };

  return title === undefined
    ? ''
    : inline(argument(title), nothing)
        .map((child) => hastText(child))
        .join('')
        .replaceAll(/ +/g, ' ')
        .trim();
}

/** A paper `inlinePaper` has put together, as a page's title and tree. */
export function paperTree(source: string, slug: string): Paper {
  const document = BODY.exec(source);

  if (document === null) {
    throw new Error(
      String.raw`${slug}.tex has no \begin{document} … \end{document}.`,
    );
  }

  const nodes = parseTex(document[1] ?? '');
  const index = {
    references: readReferences(nodes),
    numbers: floatNumbers(nodes),
  };

  return {
    title: paperTitle(source.slice(0, document.index)),
    tree: { type: 'root', children: blocks(nodes, { index, slug }) },
  };
}
