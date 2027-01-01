import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import rule from './barrel-reexports-only';
import { reporter } from './rule-reports.test-kit';

// test-reads: none -- every case is a string

const ROOT = path.resolve('/repo');
const lint = reporter('barrel-reexports-only', rule, { cwd: ROOT });

/** How many reports linting `code` at `file`, a path from the root, makes. */
const reports = (code: string, file = 'src/game/shared/maths/index.ts') =>
  lint(code, path.join(ROOT, file)).length;

describe('barrel-reexports-only', () => {
  for (const code of [
    "export { add, type Pair } from './leaf';",
    "export type { Pair } from './leaf';",
    "export * from './leaf';",
    "export type * from './leaf';",
    "export * as maths from './leaf';",
    "/** Sums. */\n\nimport 'server-only';\n\nexport { add } from './leaf';",
    "import '@mantine/core/styles/Paper.css';",
  ]) {
    it(`accepts ${JSON.stringify(code)}`, () => {
      assert.equal(reports(code), 0);
    });
  }

  for (const code of [
    'export const ONE = 1;',
    'const ONE = 1;',
    'export function add() {}',
    'export type One = 1;',
    'export default 1;',
    "import { add } from './leaf';\nexport { add };",
    "import type { Pair } from './leaf';\nexport type { Pair };",
    "export { add } from './leaf';\nsetUp();",
  ]) {
    it(`rejects ${JSON.stringify(code)}`, () => {
      assert.equal(reports(code), 1);
    });
  }

  it('reports a file once, however much it declares', () => {
    assert.equal(reports('export const ONE = 1;\nexport const TWO = 2;'), 1);
  });

  for (const file of [
    'src/game/shared/maths/index.node-safe.ts',
    'src/game/shared/maths/index.test-only.ts',
  ]) {
    it(`reads ${file} too`, () => {
      assert.equal(reports('export const ONE = 1;', file), 1);
    });
  }

  for (const file of [
    'src/game/shared/maths/maths.ts',
    'scripts/lib/maths/index.ts',
    'eslint/rules/maths/index.ts',
  ]) {
    it(`leaves ${file} alone`, () => {
      assert.equal(reports('export const ONE = 1;', file), 0);
    });
  }
});
