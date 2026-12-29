/**
 * The dependencies of a test that no import shows: the files it reads and the
 * scripts it spawns, which it declares in a comment of its own —
 *
 *     // test-reads: scripts/masd-check.ts src/*\/scripts/**
 *     // test-reads: none -- only a temporary directory
 *
 * paths and globs from the repository root, with `--` before a remark. Several
 * such lines add up. `.claude/rules/testing.md` § "What a test reads" says who
 * carries one.
 */

import { readFileSync } from 'node:fs';

import { parseModule } from './import-graph.ts';

const DECLARATION = /^\s*\/\/ test-reads:(.*)$/gm;

/**
 * What reaches a file no import names. A package belongs here when it opens
 * files itself, given a path.
 */
const READERS = new Set([
  'node:child_process',
  'node:fs',
  'node:fs/promises',
  'node:module',
  'node:worker_threads',
  'playwright',
  'prettier',
  'typescript',
  'wrangler',
]);

type Reads = { paths: string[]; globs: string[] };

const declared = new Map<string, Reads | undefined>();

/** What `file` declares it reads; nothing when it declares nothing. */
export function readsOf(file: string): Reads | undefined {
  if (declared.has(file)) return declared.get(file);
  const lines = [...readFileSync(file, 'utf8').matchAll(DECLARATION)].map(
    ([, line = '']) =>
      (line.split(/\s--(?:\s|$)/)[0] ?? '').split(/\s+/).filter(Boolean),
  );
  if (lines.some((line) => line.length === 0)) {
    throw new Error(`${file}: a \`test-reads:\` names nothing; write \`none\``);
  }
  const names = lines.flat().filter((name) => name !== 'none');
  const reads =
    lines.length === 0
      ? undefined
      : {
          paths: names.filter((name) => !name.includes('*')),
          globs: names.filter((name) => name.includes('*')),
        };
  declared.set(file, reads);
  return reads;
}

/** Whether `file` can reach a file its imports do not name. */
export function readsFiles(file: string): boolean {
  const { specifiers, computedImport } = parseModule(file);
  return computedImport || specifiers.some((name) => READERS.has(name));
}

const GLOB_PARTS: Record<string, string> = {
  '**/': '(?:.*/)?',
  '**': '.*',
  '*': '[^/]*',
};

/** `glob` as a pattern over whole paths, dot files included. */
export const globPattern = (glob: string): RegExp =>
  new RegExp(
    `^${glob.replaceAll(/\*\*\/|\*\*|[$()*+.?[\\\]^{|}]/g, (part) => GLOB_PARTS[part] ?? `\\${part}`)}$`,
  );
