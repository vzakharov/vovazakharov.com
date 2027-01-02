#!/usr/bin/env node

/**
 * Which of the given tests a branch can affect, for vet and `pnpm test` alike.
 * Reads the changed paths on stdin, one a line, and runs from the repository
 * root through `scripts/lib/test-files.sh`:
 *
 *   changed_files | node scripts/test-selection.ts --base <commit> <test>…
 *
 * A test is picked when
 *
 * - **it, or anything it imports, changed**, through any number of imports. A
 *   source file whose code is the same with its types, comments and layout set
 *   aside has not changed, types being the type check's to hold; one added or
 *   deleted always has;
 * - **something it declares it reads changed** (`scripts/lib/test-reads.ts`),
 *   types and comments included, since it may read the text. A declared path is
 *   followed through its own imports, as a script the test spawns; a glob is
 *   not;
 * - **it can read files and does not say which**. It then always runs, so a
 *   forgotten declaration costs time rather than a missed break;
 * - **what every test stands on changed** (`isGround` in
 *   `scripts/lib/test-reach.ts`), or the dependencies in `package.json`.
 *   `--ignore-ground` leaves this one out.
 *
 * The picked tests go to stdout, and why each was picked to stderr. A declared
 * path that matches nothing fails the run, or a rename would switch the
 * declaration off.
 */

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { changedSince } from './lib/changed-code.ts';
import { isGround, reachOf, silentReader } from './lib/test-reach.ts';

const {
  values: { base, 'ignore-ground': ignoreGround },
  positionals: tests,
} = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string' },
    'ignore-ground': { type: 'boolean', default: false },
  },
});
if (base === undefined) throw new Error('--base names no commit to read');

const { sameCode, hasNewDependencies } = changedSince(base);

const changed = readFileSync(0, 'utf8').split('\n').filter(Boolean);
const changedCode = new Set(changed.filter((file) => !sameCode(file)));

/** Why `test` runs, or nothing when the branch cannot affect it. */
function reasonFor(test: string): string | undefined {
  const { code, reads } = reachOf(test);
  const hit =
    changedCode.values().find((file) => code.has(file)) ??
    changed.find((file) => reads(file));
  if (hit !== undefined) return hit;
  const silent = silentReader(test);
  return silent === undefined
    ? undefined
    : `undeclared: ${silent} can read files and has no test-reads`;
}

const ground = [...changedCode].find((file) =>
  file === 'package.json' ? hasNewDependencies() : isGround(file),
);

const reasons = new Map(tests.map((test) => [test, reasonFor(test)]));
const everything = ground !== undefined && !ignoreGround;
const picked = tests.filter(
  (test) => everything || reasons.get(test) !== undefined,
);

const report = everything
  ? [`every test runs, since ${ground} changed`]
  : [
      `the branch reaches ${picked.length} of ${tests.length} test files`,
      ...picked.map((test) => `  ${test} <- ${reasons.get(test) ?? ''}`),
      ...(ground === undefined
        ? []
        : [`${ground} changed too, for which vet runs every test`]),
    ];
process.stderr.write(`test-selection: ${report.join('\n')}\n`);
process.stdout.write(picked.map((test) => `${test}\n`).join(''));
