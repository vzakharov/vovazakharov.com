/** No `import 'server-only'`: pure functions, which the tests run outside any bundler. */

import type { Macro, Node } from '@unified-latex/unified-latex-types';
import type { Element, ElementContent, Properties } from 'hast';
import temml from 'temml';

import { citedRanges, type Reference } from './references';
import { argument, isMacro, nameArgument, texSource } from './tex-ast';
import { accented, combiningMark, typeset } from './typeset';

/** What a paper's text points at, read off the whole of it before any is set. */
export type PaperIndex = {
  references: ReadonlyMap<string, Reference>;
  /** Each labelled float's number, by its label. */
  numbers: ReadonlyMap<string, number>;
};

export function element(
  tagName: string,
  properties: Properties,
  children: ElementContent[],
): Element {
  return { type: 'element', tagName, properties, children };
}

export function text(value: string): ElementContent {
  return { type: 'text', value };
}

export function unknownTex(kind: string, name: string): Error {
  return new Error(
    `The page does not know the ${kind} \`${name}\`. Teach it in ` +
      `src/blog/shared/content/tex/, or write the text without it.`,
  );
}

/** The in-page address of a label or a reference: `tab:ordinary` is `#tab-ordinary`. */
export function anchor(name: string): string {
  return name.replaceAll(/[^\w-]+/g, '-');
}

export function referenceAnchor(key: string): string {
  return `ref-${anchor(key)}`;
}

/** MathML, which a browser sets with no stylesheet or script of ours. */
export function math(nodes: Node[], displayMode = false): ElementContent {
  const value = temml.renderToString(texSource(nodes), {
    displayMode,
    throwOnError: true,
  });

  return { type: 'raw', value };
}

/** The tags a macro's argument is set in. */
const STYLED: Readonly<Record<string, string>> = {
  emph: 'em',
  textbf: 'strong',
  textit: 'em',
  textsuperscript: 'sup',
  textsubscript: 'sub',
};

/** Macros that stand for a character. */
const CHARACTERS: Readonly<Record<string, string>> = {
  '%': '%',
  '&': '&',
  $: '$',
  '#': '#',
  _: '_',
  '{': '{',
  '}': '}',
  ' ': ' ',
  ',': '\u202F',
  '\\': ' ',
  ldots: '…',
  dots: '…',
  textasciitilde: '~',
  textpm: '±',
  newblock: ' ',
  l: 'ł',
  L: 'Ł',
  o: 'ø',
  O: 'Ø',
  ss: 'ß',
};

/** Macros that shape the PDF alone. */
const UNSET = new Set(['centering', 'small', 'footnotesize', 'noindent']);

function look<T>(found: ReadonlyMap<string, T>, name: string, what: string): T {
  const value = found.get(name);

  if (value === undefined) throw new Error(`No ${what} is called \`${name}\`.`);

  return value;
}

function cited(macro: Macro, { references }: PaperIndex): Reference[] {
  return nameArgument(macro)
    .split(',')
    .map((key) => look(references, key.trim(), 'reference'));
}

function referenceLink({ key, number }: Reference): Element {
  return element('a', { href: `#${referenceAnchor(key)}` }, [
    text(String(number)),
  ]);
}

function citation(macro: Macro, index: PaperIndex): ElementContent[] {
  const ranges = citedRanges(cited(macro, index)).flatMap(
    ({ first, last }, position) => [
      ...(position === 0 ? [] : [text(', ')]),
      referenceLink(first),
      ...(first === last ? [] : [text('–'), referenceLink(last)]),
    ],
  );

  return [text('['), ...ranges, text(']')];
}

/** What one macro sets, given that it is not an accent or a character. */
function setMacro(macro: Macro, index: PaperIndex): ElementContent[] {
  const name = macro.content;
  const tagName = STYLED[name];

  if (tagName !== undefined) {
    return [element(tagName, {}, inline(argument(macro), index))];
  }

  switch (name) {
    case 'texttt':
    case 'path': {
      return [element('code', {}, [text(nameArgument(macro))])];
    }
    case 'url': {
      const href = nameArgument(macro);

      return [element('a', { href }, [text(href)])];
    }
    case 'href': {
      const href = texSource(argument(macro, 2)).trim();

      return [element('a', { href }, inline(argument(macro), index))];
    }
    case 'ref': {
      const label = nameArgument(macro);
      const number = look(index.numbers, label, 'table or figure');

      return [element('a', { href: `#${anchor(label)}` }, [text(`${number}`)])];
    }
    case 'citep': {
      return citation(macro, index);
    }
    case 'citet': {
      return cited(macro, index).flatMap((reference, position) => [
        text(`${position === 0 ? '' : ', '}${reference.authors} [`),
        referenceLink(reference),
        text(']'),
      ]);
    }
    default: {
      throw unknownTex('macro', `\\${name}`);
    }
  }
}

/** The text an accent falls on, which TeX lets stand bare or in braces. */
function accentTarget(node: Node | undefined): string {
  if (node?.type === 'string') return node.content;
  if (node?.type === 'group') return accentTarget(node.content[0]);

  throw new Error('An accent macro has no letter to go over.');
}

/** What the first of a run's nodes comes to, and how many of them it took. */
type Piece = {
  typed?: string;
  placed?: ElementContent[];
  taken?: number;
};

function macroPiece(macro: Macro, rest: Node[], index: PaperIndex): Piece {
  const name = macro.content;
  const character = CHARACTERS[name];
  const mark = combiningMark(name);
  // `\c c` needs the space TeX ends the macro's name at.
  const gap = rest[0]?.type === 'whitespace' ? 1 : 0;

  if (UNSET.has(name)) return {};
  if (character !== undefined) return { typed: character };

  if (mark !== undefined) {
    return { typed: accented(mark, accentTarget(rest[gap])), taken: 2 + gap };
  }

  // `\penalty0 10380` — a line-breaking hint, its number and a space.
  if (name === 'penalty') {
    return { taken: rest[1]?.type === 'whitespace' ? 3 : 2 };
  }

  return { placed: setMacro(macro, index) };
}

function firstPiece([node, ...rest]: Node[], index: PaperIndex): Piece {
  if (node === undefined || node.type === 'comment') return {};
  if (node.type === 'string') return { typed: node.content };
  if (node.type === 'inlinemath') return { placed: [math(node.content)] };
  if (node.type === 'whitespace' || node.type === 'parbreak') {
    return { typed: ' ' };
  }

  if (node.type === 'group') {
    const inner = inline(node.content, index);
    const [only] = inner;

    return inner.length === 1 && only?.type === 'text'
      ? { typed: only.value }
      : { placed: inner };
  }

  if (isMacro(node)) return macroPiece(node, rest, index);

  throw new Error(`The page cannot set \`${texSource(node)}\` in a line.`);
}

/**
 * Running text as page elements. A macro nothing here knows fails the build:
 * it would otherwise reach the reader as its own source, or vanish.
 */
export function inline(nodes: Node[], index: PaperIndex): ElementContent[] {
  const set: ElementContent[] = [];
  /** Text since the last element, set in one go: a dash is several nodes. */
  let run = '';
  let position = 0;

  const flush = () => {
    if (run !== '') set.push(text(typeset(run)));
    run = '';
  };

  while (position < nodes.length) {
    const {
      typed = '',
      placed,
      taken = 1,
    } = firstPiece(nodes.slice(position), index);

    position += taken;
    run += typed;

    if (placed !== undefined) {
      flush();
      set.push(...placed);
    }
  }

  flush();

  return set;
}
