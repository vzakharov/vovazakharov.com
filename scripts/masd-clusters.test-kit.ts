/**
 * What the tests of `pnpm masd:clusters` share: each runs the real script in a
 * throwaway tree, as `masd-check.test-kit.ts` describes.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// test-reads: scripts/masd-clusters.ts

const SCRIPT = path.resolve(import.meta.dirname, 'masd-clusters.ts');
const TSX = path.resolve(import.meta.dirname, '../node_modules/.bin/tsx');

/** Fixture files, keyed by path relative to the tree's root. */
export type Tree = Record<string, string>;

/** A file importing each of `imports`, relative to the folder it sits in. */
export const importing = (...imports: string[]): string =>
  [
    ...imports.map((file, index) => `import * as m${index} from './${file}';`),
    `export const used = [${imports.map((_, index) => `m${index}`).join(', ')}];`,
  ].join('\n');

/** Runs the script in `tree`, which a router enters by its feed slice unless `tree` says otherwise. */
export function run(tree: Tree): { status: number; stdout: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'masd-clusters-'));
  const files = {
    'sites/site/app/page.tsx': "export * from '@/app/features/feed';",
    ...tree,
  };
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(dir, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  const { error, status, stdout } = spawnSync(TSX, [SCRIPT], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(error, undefined);
  return { status: status ?? -1, stdout };
}
