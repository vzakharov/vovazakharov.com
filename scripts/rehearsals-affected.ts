#!/usr/bin/env node

/**
 * Which of the cube's rehearsals the branch can affect:
 *
 *   pnpm rehearsals:affected                  # against the default branch
 *   pnpm rehearsals:affected --base <commit>  # against that commit
 *   pnpm rehearsals:affected --json           # their names alone, for a workflow
 *
 * A change to a file some rehearsal runs, its types, comments and layout set
 * aside, affects every rehearsal unless `SUBJECTS` in
 * `scripts/lib/rehearsals.ts` says whose the file is.
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { changedSince } from './lib/changed-code.ts';
import { affectedBy, rehearsals } from './lib/rehearsals.ts';
import { MAX_BUFFER } from './lib/test-reach.ts';

// test-reads: src/kernel/scripts/lib/changed-files.sh

const {
  values: { base: given, json },
} = parseArgs({
  options: { base: { type: 'string' }, json: { type: 'boolean' } },
});

const HELPERS = path.resolve(
  import.meta.dirname,
  '../src/kernel/scripts/lib/changed-files.sh',
);

/** What `name`, of the helpers vet reads a branch by, says of this one. */
const told = (name: string): string =>
  execFileSync('bash', ['-c', `source "$0" && ${name}`, HELPERS], {
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
    env: { ...process.env, ...(given !== undefined && { MERGE_BASE: given }) },
  }).trim();

const { sameCode, hasNewDependencies } = changedSince(
  told('merge_base_with_default'),
);
const changed = told('changed_files').split('\n').filter(Boolean);
const reasons = affectedBy(
  changed.filter((file) => !sameCode(file)),
  changed.includes('package.json') && hasNewDependencies(),
);
if (json === true) {
  process.stdout.write(`${JSON.stringify([...reasons.keys()])}\n`);
} else {
  const all = [...rehearsals().keys()];
  const skipped = all.filter((name) => !reasons.has(name));
  const lines = [
    `The branch can affect ${String(reasons.size)} of ${String(all.length)} rehearsals.`,
    ...[...reasons].map(([name, reason]) => `  ${name} <- ${reason}`),
    ...(skipped.length === 0 ? [] : [`Not affected: ${skipped.join(', ')}`]),
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}
