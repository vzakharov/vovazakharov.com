import type { Rule } from 'eslint';
import path from 'node:path';
import ts from 'typescript';

import { isPublicApi } from '../masd-graph';
import { hasTypeServices } from './type-services';

// A function's JSDoc describes that function; what the functions behind one
// barrel are together has no home but the barrel. The convention is
// `.claude/rules/barrels.md`.

/** How many functions a barrel re-exports before it is a group to describe. */
const GROUP = 2;

/** The longest docstring allowed, in characters of its text: about four lines. */
export const MAX_DOCSTRING = 320;

/** The shader type, whose values stand for functions though none can be called. */
const SHADER = 'Wgsl';

const LIST_ITEM = /^(?:[*+-]|\d+[.)])\s/;

/**
 * The lines of the docstring `source` opens with, their `*` gutter taken off, or
 * `undefined` when the first thing in the file is anything else or says nothing
 * outside its tags.
 */
function docstringLines(source: string): string[] | undefined {
  const block = /^\s*\/\*\*(?!\/)([\s\S]*?)\*\//.exec(source)?.[1];
  if (block === undefined) return undefined;
  const lines = block
    .split('\n')
    .map((line) => line.replace(/^\s*\*(?!\*)/, '').trim());
  const from = lines.findIndex((line) => line !== '');
  if (from === -1 || lines[from]!.startsWith('@')) return undefined;
  return lines.slice(from, lines.findLastIndex((line) => line !== '') + 1);
}

/**
 * The text of the docstring `source` opens with, on one line, so its length
 * does not turn on where the lines break.
 */
export const barrelDocstring = (source: string): string | undefined =>
  docstringLines(source)
    ?.filter((line) => line !== '')
    .join(' ');

/** What is wrong with the shape of the docstring `source` opens with, if it has one. */
export function docstringFault(
  source: string,
): 'paragraphs' | 'tooLong' | undefined {
  const lines = docstringLines(source);
  if (lines === undefined) return undefined;
  if (lines.some((line) => line === '' || LIST_ITEM.test(line))) {
    return 'paragraphs';
  }
  return lines.join(' ').length > MAX_DOCSTRING ? 'tooLong' : undefined;
}

/**
 * How many functions `file` exports to its importers: values that can be
 * called, classes and shaders, whether declared there or re-exported.
 */
export function exportedFunctions(
  checker: ts.TypeChecker,
  file: ts.SourceFile,
): number {
  const module = checker.getSymbolAtLocation(file);
  if (module === undefined) return 0;
  return checker.getExportsOfModule(module).filter((exported) => {
    if (exported.declarations?.some(ts.isTypeOnlyExportDeclaration)) {
      return false;
    }
    const target =
      exported.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exported)
        : exported;
    if (!(target.flags & ts.SymbolFlags.Value)) return false;
    const type = checker.getTypeOfSymbolAtLocation(target, file);
    return (
      type.getCallSignatures().length > 0 ||
      type.getConstructSignatures().length > 0 ||
      type.aliasSymbol?.name === SHADER
    );
  }).length;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require a barrel under src/ that groups functions to open with a short docstring saying what the group is (type-aware)',
    },
    schema: [],
    messages: {
      missing:
        'This barrel re-exports {{count}} functions and nothing says what they are together. Open the file with a `/** … */` docstring: what the group is, in one sentence that stands alone, then the neighbour it is easily taken for or a rule all its exports share — never a list of the exports. See .claude/rules/barrels.md.',
      paragraphs:
        'A barrel’s docstring is one paragraph, with no blank line and no list. Keep what the group is and where it ends; what one export does goes to that export’s JSDoc. See .claude/rules/barrels.md.',
      tooLong:
        'This barrel’s docstring is {{length}} characters long, over the {{max}} allowed. Keep what the group is and where it ends; what one export does goes to that export’s JSDoc. See .claude/rules/barrels.md.',
    },
  },

  create(context) {
    const fromSrc = path.relative(
      path.join(context.cwd, 'src'),
      context.filename,
    );
    if (fromSrc.startsWith('..') || !isPublicApi(context.filename)) return {};

    return {
      Program() {
        const { text, parserServices } = context.sourceCode;
        const loc = { line: 1, column: 0 };
        const docstring = barrelDocstring(text);
        const fault = docstringFault(text);
        if (fault !== undefined) {
          context.report({
            loc,
            messageId: fault,
            data: {
              length: String(docstring?.length),
              max: String(MAX_DOCSTRING),
            },
          });
        }
        const services: unknown = parserServices;
        if (docstring !== undefined || !hasTypeServices(services)) return;
        const file = services.program.getSourceFile(context.filename);
        if (file === undefined) return;
        const count = exportedFunctions(
          services.program.getTypeChecker(),
          file,
        );
        if (count >= GROUP) {
          context.report({
            loc,
            messageId: 'missing',
            data: { count: String(count) },
          });
        }
      },
    };
  },
};

export default rule;
