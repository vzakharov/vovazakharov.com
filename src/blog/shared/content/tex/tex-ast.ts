/** No `import 'server-only'`: pure functions, which the tests run outside any bundler. */

import type {
  Argument,
  Environment,
  Macro,
  Node,
} from '@unified-latex/unified-latex-types';
import { getParser } from '@unified-latex/unified-latex-util-parse';
import { printRaw } from '@unified-latex/unified-latex-util-print-raw';

/**
 * How many arguments a macro takes, where the parser would not know: natbib's,
 * booktabs', and the ones a paper's own preamble defines for the page.
 */
const MACROS = {
  addlinespace: { signature: 'o' },
  alttext: { signature: 'm' },
  citep: { signature: 'm' },
  citet: { signature: 'm' },
  path: { signature: 'm' },
  plot: { signature: 'm' },
};

const parser = getParser({ macros: MACROS });

export function parseTex(source: string): Node[] {
  return parser.parse(source).content;
}

/** A node's source again, which is how math and addresses are read. */
export function texSource(nodes: Node | Node[]): string {
  return printRaw(nodes);
}

type WithArguments = { args?: Argument[] };

/** An argument by its place from the end, where a macro's own come after its optional ones. */
export function argument({ args = [] }: WithArguments, fromEnd = 1): Node[] {
  return args.at(-fromEnd)?.content ?? [];
}

/** An argument that names something — a label, a key, a file — rather than being set. */
export function nameArgument(node: WithArguments): string {
  return texSource(argument(node)).trim();
}

export function isMacro(node: Node | undefined, name?: string): node is Macro {
  return (
    node?.type === 'macro' && (name === undefined || node.content === name)
  );
}

export function isEnvironment(
  node: Node,
  ...names: string[]
): node is Environment {
  return (
    (node.type === 'environment' || node.type === 'mathenv') &&
    names.includes(environmentName(node))
  );
}

type WithEnvironmentName = { env: unknown };

/** The parser gives a math environment's name as a node and any other's as a string. */
export function environmentName({ env }: WithEnvironmentName): string {
  if (typeof env === 'string') return env;

  return typeof env === 'object' && env !== null && 'content' in env
    ? String(env.content)
    : '';
}

/** The first `\name{…}` directly in `nodes`, read as a name. */
export function findName(nodes: Node[], name: string): string | undefined {
  const macro = nodes.find((node) => isMacro(node, name));

  return macro === undefined || !isMacro(macro)
    ? undefined
    : nameArgument(macro);
}

/** Whether a node sets nothing: a space, a line's comment, a blank line. */
export function isBlank(node: Node): boolean {
  return ['whitespace', 'parbreak', 'comment'].includes(node.type);
}

/** `nodes` without the blank ones at either end. */
export function trimmed(nodes: Node[]): Node[] {
  const first = nodes.findIndex((node) => !isBlank(node));
  const last = nodes.findLastIndex((node) => !isBlank(node));

  return first === -1 ? [] : nodes.slice(first, last + 1);
}
