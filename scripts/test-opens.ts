#!/usr/bin/env node

/**
 * Fails when a test opened a file of the repository that `scripts/test-selection.ts`
 * does not know it reads: a branch changing that file alone would leave the
 * test out. Reads strace's log of the run, from the repository root, through
 * `scripts/lib/test-files.sh`:
 *
 *   node scripts/test-opens.ts <log> <test>…
 *
 * Not held to it: a test that runs on every branch anyway, and a file whose
 * change runs every test. `package.json` counts as one, though a change to its
 * `scripts` alone does not: Node opens it for every test, so one that reads the
 * scripts cannot be told apart.
 *
 * What it cannot see: a file opened on some runs and not on this one, and one
 * only listed or looked for. A log that shows nothing of a test is a warning,
 * since it says something of strace and nothing of the test.
 */

import { createReadStream, realpathSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

import { openedByTest } from './lib/opened-files.ts';
import { isGround, reachOf, silentReader, tree } from './lib/test-reach.ts';

const [log, ...tests] = process.argv.slice(2);
if (log === undefined) throw new Error('usage: test-opens.ts <log> <test>…');

const root = realpathSync('.');
const fullPath = (test: string): string => path.join(root, test);
const opened = await openedByTest(
  createInterface({ input: createReadStream(log) }),
  new Set(tests.map((test) => fullPath(test))),
);

/** The repository's files that `test` opened and nothing says it reads. */
function undeclared(test: string): string[] {
  if (silentReader(test) !== undefined) return [];
  const { code, reads } = reachOf(test);
  return [...(opened.get(fullPath(test)) ?? [])]
    .map((file) => path.relative(root, file))
    .filter(
      (file) =>
        tree.has(file) &&
        file !== 'package.json' &&
        !isGround(file) &&
        !code.has(file) &&
        !reads(file),
    )
    .toSorted();
}

// A green run says it was watched, or it would read like one that was not.
process.stderr.write(
  `test-opens: strace saw what ${opened.size} of ${tests.length} test files opened\n`,
);

const unseen = tests.filter((test) => !opened.has(fullPath(test)));
if (unseen.length > 0) {
  // Of a GitHub run's warnings, scripts/vet.sh prints only those with a title.
  const prefix =
    process.env['GITHUB_ACTIONS'] === 'true'
      ? '::warning title=Test reads unchecked::'
      : 'test-opens: ';
  process.stderr.write(
    `${prefix}strace's log shows nothing of ${unseen.length} of ${tests.length} test files, so what they open went unchecked: ${unseen.join(' ')}\n`,
  );
}

const missing = tests.flatMap((test) =>
  undeclared(test).map((file) => `  ${test} opens ${file}`),
);
if (missing.length > 0) {
  process.stderr.write(
    `test-opens: a change to these files alone would not run the test that opens them. Name each in a \`test-reads:\` comment (.claude/rules/testing.md):\n${missing.join('\n')}\n`,
  );
  process.exitCode = 1;
}
