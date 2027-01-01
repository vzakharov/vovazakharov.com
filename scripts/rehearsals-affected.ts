#!/usr/bin/env node

/**
 * Which of the cube's rehearsals the branch can affect, and where each plays:
 *
 *   pnpm rehearsals:affected                  # against the default branch
 *   pnpm rehearsals:affected --base <commit>  # against that commit
 *   pnpm rehearsals:affected --json           # for a workflow: see `Answer`
 *
 * It says of each it picks which changed file decided it, and names those it
 * leaves out. What counts is `scripts/lib/rehearsals.ts`'s: a file some
 * rehearsal runs, its comments and layout set aside, is every rehearsal's
 * unless `SUBJECTS` there says whose it is.
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { changedSince } from './lib/changed-code.ts';
import { affectedBy, needingCard, rehearsals } from './lib/rehearsals.ts';
import { MAX_BUFFER } from './lib/test-reach.ts';

// test-reads: src/kernel/scripts/lib/changed-files.sh

/** What `--json` prints: the affected, and all that need a card. */
type Answer = { affected: string[]; onCard: string[] };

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
const onCard = needingCard();
const all = [...rehearsals().keys()];

const listed = (names: readonly string[]): string[] =>
  names.flatMap((name) => {
    const reason = reasons.get(name);
    return reason === undefined ? [] : [`  ${name} <- ${reason}`];
  });

if (json === true) {
  const answer: Answer = { affected: [...reasons.keys()], onCard };
  process.stdout.write(`${JSON.stringify(answer)}\n`);
} else {
  const cards = listed(onCard);
  const free = listed(all.filter((name) => !onCard.includes(name)));
  const skipped = all.filter((name) => !reasons.has(name));
  const lines = [
    `The branch can affect ${String(reasons.size)} of ${String(all.length)} rehearsals.`,
    ...(cards.length === 0
      ? []
      : [
          'On a card, each by its own `pnpm on:gpu rehearse:<name>`:',
          ...cards,
        ]),
    ...(free.length === 0
      ? []
      : [
          'On free runners, by `rehearsals.yml` (.claude/rules/rehearsals.md):',
          ...free,
        ]),
    ...(skipped.length === 0 ? [] : [`Not affected: ${skipped.join(', ')}`]),
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}
