#!/usr/bin/env tsx

/**
 * Runs a drawing script of the pushed HEAD with its browser on a rented card,
 * or in software where there is none to be had, and brings back what it wrote.
 *
 *   pnpm on:gpu time:cube --against origin/main
 *   pnpm on:gpu check      # only says whether a card could be rented now
 *
 * It spends the Vast account's money: one card a run, under $0.50 an hour, for
 * at most half an hour. What came back is in `tmp/gpu/<run>/`, `renderer.json`
 * there saying what drew it.
 */

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import nodePath from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { scriptSchema } from './lib/scripts.ts';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

// test-reads: none -- what a run brought back, only when run

const REPOSITORY = 'repos/vzakharov/vovazakharov.com/actions';
const POLL_MS = 15_000;

const runSchema = z.object({
  id: z.number(),
  display_title: z.string(),
  html_url: z.string(),
  status: z.string(),
  conclusion: z.string().nullable(),
});
type Run = z.infer<typeof runSchema>;

const gh = (args: string[]) =>
  execFileSync('gh', ['api', ...args], {
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });

const asked = <T>(path: string, schema: z.ZodType<T>): T =>
  schema.parse(JSON.parse(gh([`${REPOSITORY}/${path}`]).toString()));

const git = (args: string[]) =>
  execFileSync('git', args, { cwd: REPO_ROOT }).toString().trim();

/** HEAD, which the runner can only check out if it is pushed. */
function pushedHead(): string {
  if (git(['status', '--porcelain']) !== '')
    throw new Error('Commit and push first: a run takes the pushed HEAD');
  if (git(['rev-list', 'HEAD', '--not', '--remotes=origin']) !== '')
    throw new Error('Push first: a run takes the pushed HEAD');
  return git(['rev-parse', 'HEAD']);
}

/** The run dispatched as `id`, which GitHub lists a few seconds later. */
async function found(id: string, tries = 20): Promise<Run> {
  const { workflow_runs: runs } = asked(
    'workflows/gpu-run.yml/runs?event=workflow_dispatch&per_page=30',
    z.object({ workflow_runs: z.array(runSchema) }),
  );
  const run = runs.find(({ display_title: title }) => title.endsWith(id));
  if (run) return run;
  if (tries <= 1) throw new Error('GitHub never listed the run');
  await sleep(3000);
  return found(id, tries - 1);
}

async function finished(id: number): Promise<Run> {
  const run = asked(`runs/${String(id)}`, runSchema);
  if (run.status === 'completed') return run;
  await sleep(POLL_MS);
  return finished(id);
}

/** Unpacks what run `id` uploaded, and answers where, or `undefined` for nothing. */
function broughtBack(id: number): string | undefined {
  const { artifacts } = asked(
    `runs/${String(id)}/artifacts`,
    z.object({ artifacts: z.array(z.object({ id: z.number() })) }),
  );
  const [artifact] = artifacts;
  if (!artifact) return undefined;
  const directory = nodePath.join(REPO_ROOT, 'tmp/gpu', String(id));
  fs.mkdirSync(directory, { recursive: true });
  const zip = `${directory}.zip`;
  fs.writeFileSync(
    zip,
    gh([`${REPOSITORY}/artifacts/${String(artifact.id)}/zip`]),
  );
  execFileSync('unzip', ['-qo', zip, '-d', directory]);
  fs.unlinkSync(zip);
  return directory;
}

const [name = '', ...args] = process.argv.slice(2);
const isCheck = name === 'check';
const id = randomBytes(6).toString('hex');
const inputs = isCheck
  ? { mode: 'check', id }
  : {
      mode: 'run',
      id,
      script: scriptSchema.parse(name),
      args: JSON.stringify(args),
      sha: pushedHead(),
    };
gh([
  '-X',
  'POST',
  `${REPOSITORY}/workflows/gpu-run.yml/dispatches`,
  '-f',
  'ref=main',
  ...Object.entries(inputs).flatMap(([key, value]) => [
    '-f',
    `inputs[${key}]=${value}`,
  ]),
]);
const started = await found(id);
process.stdout.write(`${started.html_url}\n`);
const { conclusion } = await finished(started.id);
const directory = isCheck ? undefined : broughtBack(started.id);
if (directory !== undefined) {
  process.stdout.write(`${directory}\n`);
  const report = nodePath.join(directory, 'renderer.json');
  if (fs.existsSync(report))
    process.stdout.write(`${fs.readFileSync(report, 'utf8')}\n`);
}
process.stdout.write(`The run ended: ${conclusion ?? 'unknown'}\n`);
if (conclusion !== 'success') process.exitCode = 1;
