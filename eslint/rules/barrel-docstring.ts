import type { Rule } from 'eslint';
import path from 'node:path';
import ts from 'typescript';

import { isPublicApi } from '../masd-graph';
import { hasTypeServices } from './type-services';

// The convention this holds, and its reasons, are `.claude/rules/barrels.md`.

/** How many functions a barrel re-exports before it is a group to describe. */
const GROUP = 2;

/** The most lines a docstring's text may take, its opening and closing marks aside. */
export const MAX_LINES = 3;

/** The widest any line of it may be, gutter included: what makes a line one line. */
export const MAX_COLUMNS = 80;

/** The shader type, whose values stand for functions though none can be called. */
const SHADER = 'Wgsl';

const LIST_ITEM = /^(?:[*+-]|\d+[).])\s/;

/** The docstring a file may open with, its marks included. */
const OPENING = /^\s*(\/\*\*(?!\/)[\S\s]*?\*\/)/;

/**
 * The lines of the docstring `source` opens with, their `*` gutter taken off, or
 * `undefined` when the first thing in the file is anything else or says nothing
 * outside its tags.
 */
function docstringLines(source: string): string[] | undefined {
  const written = OPENING.exec(source)?.[1];
  if (written === undefined) return undefined;
  const lines = written
    .slice('/**'.length, -'*/'.length)
    .split('\n')
    .map((line) => line.replace(/^\s*\*(?!\*)/, '').trim());
  const from = lines.findIndex((line) => line !== '');
  if (from === -1 || lines[from]!.startsWith('@')) return undefined;
  return lines.slice(from, lines.findLastIndex((line) => line !== '') + 1);
}

/** How many columns the docstring `source` opens with takes at its widest, 0 without one. */
const docstringColumns = (source: string): number =>
  Math.max(
    ...(OPENING.exec(source)?.[1] ?? '').split('\n').map((line) => line.length),
  );

/** What is wrong with the shape of a docstring of `lines`, `columns` wide, if anything. */
function docstringFault(
  lines: readonly string[],
  columns: number,
): 'paragraphs' | 'tooLong' | undefined {
  if (lines.some((line) => line === '' || LIST_ITEM.test(line))) {
    return 'paragraphs';
  }
  return lines.length > MAX_LINES || columns > MAX_COLUMNS
    ? 'tooLong'
    : undefined;
}

/**
 * How many functions `file` exports to its importers: values that can be
 * called, classes and shaders, whether declared there or re-exported.
 */
function exportedFunctions(
  checker: ts.TypeChecker,
  file: ts.SourceFile,
): number {
  const barrel = checker.getSymbolAtLocation(file);
  if (barrel === undefined) return 0;
  return checker.getExportsOfModule(barrel).filter((exported) => {
    if (exported.declarations?.some(ts.isTypeOnlyExportDeclaration) === true) {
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
        'This barrel’s docstring takes {{lines}} lines, the widest of {{columns}} columns; {{maxLines}} lines of {{maxColumns}} are allowed. Keep what the group is and where it ends; what the group holds goes first. See .claude/rules/barrels.md.',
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
        const sourceCode = context.sourceCode;
        const loc = { line: 1, column: 0 };
        const lines = docstringLines(sourceCode.text);
        if (lines !== undefined) {
          const columns = docstringColumns(sourceCode.text);
          const fault = docstringFault(lines, columns);
          if (fault !== undefined) {
            context.report({
              loc,
              messageId: fault,
              data: {
                lines: String(lines.length),
                columns: String(columns),
                maxLines: String(MAX_LINES),
                maxColumns: String(MAX_COLUMNS),
              },
            });
          }
          return;
        }
        const services: unknown = sourceCode.parserServices;
        if (!hasTypeServices(services)) return;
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
