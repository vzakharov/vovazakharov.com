import * as parser from '@typescript-eslint/parser';
import { Linter } from 'eslint';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';

import rule, { MAX_COLUMNS, MAX_LINES } from './barrel-docstring';

// test-reads: none -- only a temporary directory

/** The default library and the ambient `@types`, left out: the rule asks nothing of them, and each case would parse them anew. */
const BARE_PROGRAM = { noEmit: true, noLib: true, types: [] };

const LEAF = `
export const add = (a: number, b: number) => a + b;
export function sub(a: number, b: number) { return a - b; }
export class Sum {}
export type Wgsl = { listing: string };
export const wave: Wgsl = { listing: 'fn wave() {}' };
export const foam: Wgsl = { listing: 'fn foam() {}' };
export type Pair = [number, number];
export const ONE = 1;
export const TWO = 2;
`;

/** What linting a barrel of `text`, at `file` beside the leaf, reports. */
function reports(text: string, file = 'src/game/shared/maths/index.ts') {
  const root = mkdtempSync(path.join(tmpdir(), 'barrel-docstring-'));
  const barrel = path.join(root, file);
  const leaf = path.join(path.dirname(barrel), 'leaf.ts');
  mkdirSync(path.dirname(barrel), { recursive: true });
  writeFileSync(barrel, text);
  writeFileSync(leaf, LEAF);
  const program = ts.createProgram([barrel, leaf], BARE_PROGRAM);
  return new Linter({ configType: 'flat', cwd: root })
    .verify(
      text,
      [
        {
          files: ['**/*.ts'],
          languageOptions: { parser, parserOptions: { programs: [program] } },
          plugins: { vova: { rules: { 'barrel-docstring': rule } } },
          rules: { 'vova/barrel-docstring': 'error' },
        },
      ],
      barrel,
    )
    .map(({ message, messageId, ruleId }) => {
      assert.equal(ruleId, 'vova/barrel-docstring', message);
      return messageId;
    });
}

const TWO_FUNCTIONS = "export { add, sub } from './leaf';";
const DESCRIBED = `/** Sums and differences. */\n\n${TWO_FUNCTIONS}`;

/** A docstring of `count` lines, each `columns` wide with its gutter. */
function docstring(count: number, columns: number): string {
  const line = ` * ${'x'.repeat(columns - ' * '.length)}\n`;
  return `/**\n${line.repeat(count)} */\n\n${TWO_FUNCTIONS}`;
}

describe('barrel-docstring', () => {
  for (const [name, exports] of [
    ['two functions', TWO_FUNCTIONS],
    ['two functions behind a star', "export * from './leaf';"],
    ['a class beside a function', "export { add, Sum } from './leaf';"],
    ['two shaders', "export { foam, wave } from './leaf';"],
    [
      'functions declared in the barrel',
      'export const f = () => 1;\nexport function g() {}',
    ],
  ] as const) {
    it(`asks for a docstring over ${name}`, () => {
      assert.deepEqual(reports(exports), ['missing']);
    });
  }

  for (const [name, exports] of [
    [
      'one function and any number of constants',
      "export { add, ONE, TWO } from './leaf';",
    ],
    [
      'a type-only export of a class',
      "export type { Pair, Sum } from './leaf';\nexport { add, type Wgsl } from './leaf';",
    ],
  ] as const) {
    it(`asks for none over ${name}`, () => {
      assert.deepEqual(reports(exports), []);
    });
  }

  it('accepts a docstring above a marker and an import', () => {
    assert.deepEqual(
      reports(
        `/** Sums. */\n\n// masd-disable insignificant -- soon\nimport './leaf';\n${TWO_FUNCTIONS}`,
      ),
      [],
    );
  });

  for (const [name, opening] of [
    ['a line comment', '// Sums and differences.'],
    ['a plain block comment', '/* Sums and differences. */'],
    ['a block of tags alone', '/** @public */'],
    ['an empty block', '/** */'],
    [
      'a docstring below a marker',
      '// masd-disable insignificant -- soon\n/** Sums. */',
    ],
  ] as const) {
    it(`does not take ${name} for a docstring`, () => {
      assert.deepEqual(reports(`${opening}\n${TWO_FUNCTIONS}`), ['missing']);
    });
  }

  it('counts the lines as they are written, however short', () => {
    assert.deepEqual(reports(docstring(MAX_LINES, MAX_COLUMNS)), []);
    assert.deepEqual(reports(docstring(MAX_LINES + 1, 10)), ['tooLong']);
  });

  it('takes no line wider than the columns allowed', () => {
    assert.deepEqual(reports(docstring(1, MAX_COLUMNS + 1)), ['tooLong']);
    const inline = (columns: number) =>
      `/** ${'x'.repeat(columns - '/**  */'.length)} */\n\n${TWO_FUNCTIONS}`;
    assert.deepEqual(reports(inline(MAX_COLUMNS)), []);
    assert.deepEqual(reports(inline(MAX_COLUMNS + 1)), ['tooLong']);
  });

  it('allows one paragraph and no list', () => {
    assert.deepEqual(
      reports(`/**\n * Sums.\n *\n * Differences.\n */\n\n${TWO_FUNCTIONS}`),
      ['paragraphs'],
    );
    assert.deepEqual(
      reports(`/**\n * Both:\n * - sums\n */\n\n${TWO_FUNCTIONS}`),
      ['paragraphs'],
    );
  });

  it('holds the shape of a docstring nobody asked for', () => {
    assert.deepEqual(
      reports(
        "/**\n * One.\n *\n * Two.\n */\n\nexport { ONE } from './leaf';",
      ),
      ['paragraphs'],
    );
  });

  it('reads the suffixed barrels too', () => {
    const suffixed = 'src/game/shared/maths/index.node-safe.ts';
    assert.deepEqual(reports(TWO_FUNCTIONS, suffixed), ['missing']);
    assert.deepEqual(reports(DESCRIBED, suffixed), []);
  });

  for (const file of [
    'backends/game/index.ts',
    'src/game/shared/maths/index.test-only.ts',
    'src/game/shared/maths/maths.ts',
  ]) {
    it(`leaves ${file} alone`, () => {
      assert.deepEqual(reports(TWO_FUNCTIONS, file), []);
    });
  }
});
