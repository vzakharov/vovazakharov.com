import * as parser from '@typescript-eslint/parser';
import { Linter } from 'eslint';
import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';

import rule from './schema-name';

const IMPORTS = [
  "import { z } from 'zod';",
  "import { createSelectSchema } from 'drizzle-zod';",
  "import { sqliteTable, text } from 'drizzle-orm/sqlite-core';",
  '',
].join('\n');

const FLAGGED = [
  ['ENTRY', 'const ENTRY = z.object({});', 'entrySchema'],
  ['CARRIED_PEN', 'const CARRIED_PEN = z.string();', 'carriedPenSchema'],
  ['BYTES_32', 'const BYTES_32 = z.string();', 'bytes32Schema'],
  ['Stroke', 'const Stroke = z.object({});', 'strokeSchema'],
  ['StrokeSchema', 'const StrokeSchema = z.object({});', 'strokeSchema'],
  ['welcome', 'const welcome = z.object({});', 'welcomeSchema'],
  [
    'Wide',
    'const baseSchema = z.object({}); const Wide = baseSchema.extend({});',
    'wideSchema',
  ],
  [
    'RECORD',
    "const table = sqliteTable('t', { id: text() }); const RECORD = createSelectSchema(table);",
    'recordSchema',
  ],
  [
    'when',
    'const when = z.codec(z.string(), z.date(), { decode: (s) => new Date(s), encode: (d) => d.toISOString() });',
    'whenSchema',
  ],
  ['inner', 'function f() { const inner = z.string(); }', 'innerSchema'],
] as const;

const SPARED = [
  ['a schema in the shape', 'const entrySchema = z.object({});'],
  [
    'plain `schema`',
    'function f() { const schema = z.string(); return schema; }',
  ],
  ['a constant list', "const TAXES = ['a', 'b'] as const;"],
  ['a parsed value', "const entry = z.string().parse('a');"],
  ['a parameter', 'function f(base: z.ZodType) { return base; }'],
  ['a destructured name', 'const { id } = z.object({ id: z.string() }).shape;'],
  ['a map of schemas', 'const SHAPES = { a: z.string() };'],
  ['a function returning a schema', 'const build = () => z.string();'],
] as const;

const fixture = (group: string, index: number) =>
  path.resolve(`${group}-${index}.fixture.ts`);

/** Held in memory at the repository's root, so `zod` resolves as it does for `src/`. */
const files = new Map<string, string>([
  ...FLAGGED.map(
    ([, code], i) => [fixture('flagged', i), IMPORTS + code] as const,
  ),
  ...SPARED.map(
    ([, code], i) => [fixture('spared', i), IMPORTS + code] as const,
  ),
]);

const options: ts.CompilerOptions = {
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  noEmit: true,
  skipLibCheck: true,
  strict: true,
};
const host = ts.createCompilerHost(options);
const program = ts.createProgram([...files.keys()], options, {
  ...host,
  fileExists: (file) => files.has(file) || host.fileExists(file),
  readFile: (file) => files.get(file) ?? host.readFile(file),
  getSourceFile: (file, languageVersion, ...rest) => {
    const text = files.get(file);
    return text === undefined
      ? host.getSourceFile(file, languageVersion, ...rest)
      : ts.createSourceFile(file, text, languageVersion, true);
  },
});

function reports(file: string): string[] {
  return new Linter({ configType: 'flat' })
    .verify(
      files.get(file) ?? '',
      [
        {
          files: ['**/*.ts'],
          languageOptions: { parser, parserOptions: { programs: [program] } },
          plugins: { vova: { rules: { 'schema-name': rule } } },
          rules: { 'vova/schema-name': 'error' },
        },
      ],
      file,
    )
    .map(({ message, ruleId }) => {
      assert.equal(ruleId, 'vova/schema-name', message);
      return message;
    });
}

describe('schema-name', () => {
  for (const [index, [name, , proposed]] of FLAGGED.entries()) {
    it(`flags \`${name}\` and proposes \`${proposed}\``, () => {
      const [message, ...others] = reports(fixture('flagged', index));
      assert.deepEqual(others, []);
      assert.ok(
        (message ?? '').startsWith(
          `\`${name}\` holds a zod schema, so name it \`${proposed}\``,
        ),
        message,
      );
    });
  }

  for (const [index, [name]] of SPARED.entries()) {
    it(`spares ${name}`, () => {
      assert.deepEqual(reports(fixture('spared', index)), []);
    });
  }
});
