/**
 * Throwaway git repositories for the tests of how tests are picked and run: a
 * commit standing in for the default branch, then the branch's own changes on
 * top. Each borrows this repository's `node_modules` by symlink, so the
 * runner's `--import tsx` resolves.
 */

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { after } from 'node:test';

// test-reads: scripts/test-changed.sh scripts/vet-test.sh
// test-reads: scripts/lib/test-files.sh scripts/test-selection.ts
// test-reads: scripts/test-opens.ts
// test-reads: src/kernel/scripts/lib/changed-files.sh

const ROOT = path.resolve(import.meta.dirname, '..');

/** Files keyed by path from the repository root; `null` deletes one. */
export type Tree = Record<string, string | null>;

type Run = { status: number | null; stdout: string; stderr: string };

/** A test file of one passing test, called `name`. */
export const named = (name: string): string =>
  `import { it } from 'node:test';\nit('${name}', () => {});\n`;

export const FAILING = `import { it } from 'node:test';\nit('fails', () => { throw new Error('ran'); });\n`;

/**
 * What the run these tests are part of may set, none of it meant for the runs
 * they start. `NODE_TEST_CONTEXT` would turn a nested runner's report into the
 * outer one's wire format.
 */
const OUTER = ['MERGE_BASE', 'NODE_TEST_CONTEXT', 'TEST_SHARD'];

/** The environment for a command started in one of these repositories. */
export function innerEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of OUTER) delete env[name];
  return env;
}

const made: string[] = [];

after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

export function write(dir: string, tree: Tree): void {
  for (const [file, content] of Object.entries(tree)) {
    const full = path.join(dir, file);
    if (content === null) {
      rmSync(full);
      continue;
    }
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}

export function git(dir: string, ...args: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(status, 0, stderr);
  return stdout.trim();
}

/** A repository whose `base` tree is the default branch and `branch` the work on top. */
export function repo(base: Tree, branch: Tree, { noBase = false } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'test-selection-'));
  made.push(dir);
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'commit.gpgsign', 'false');
  symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
  write(dir, { '.gitignore': 'node_modules\n', ...base });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  if (!noBase) git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  write(dir, branch);
  return dir;
}

/** Runs `script` of this repository, by its path from the root, in `dir`. */
export async function run(
  dir: string,
  script: string,
  args: readonly string[] = [],
  variables: Record<string, string> = {},
): Promise<Run> {
  const child = spawn('bash', [path.join(ROOT, script), ...args], {
    cwd: dir,
    env: { ...innerEnv(), ...variables },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const [stdout, stderr, status] = await Promise.all([
    text(child.stdout),
    text(child.stderr),
    new Promise<number | null>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', resolve);
    }),
  ]);
  return { status, stdout, stderr };
}

/** The tests a run reports having picked. */
export const picked = ({ stderr }: Run): string[] =>
  [...stderr.matchAll(/^ {2}(\S+) <- /gm)].map(([, file = '']) => file);

/** The names of the tests a run went on to execute. */
export const executed = ({ stdout }: Run): string[] =>
  [...stdout.matchAll(/^✔ (\S+) \(/gm)].map(([, name = '']) => name);
