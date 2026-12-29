/**
 * End-to-end tests for the nightly copy of the cube's ledger and the file a
 * build is given of it: the real script, in a throwaway clone of a throwaway
 * origin, against a server that is a file and a `gh` that is a line of shell.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

// test-reads: scripts/cube-ledger.sh src/cube/scripts/kept-ledger.ts

const SCRIPT = path.join(import.meta.dirname, 'cube-ledger.sh');
const BRANCH = 'ledger-preview';

const PLAYER = `${'A'.repeat(42)}E`;
const BOX = { about: 'find', room: '3/1/1', seq: 1 };
const PURSE = {
  about: 'player',
  player: PLAYER,
  balance: 99,
  matchboxes: [{ room: '3/1/1', matches: 1 }],
  seq: 2,
};

/** A clone, a server that says what it is told to, and the script between them. */
function stand() {
  const dir = mkdtempSync(path.join(tmpdir(), 'cube-ledger-'));
  const clone = path.join(dir, 'clone');
  const server = path.join(dir, 'server');
  const bin = path.join(dir, 'bin');
  const baked = path.join(dir, 'baked.json');
  for (const made of [server, bin]) mkdirSync(made);

  const git = (...args: string[]): string => {
    const { status, stdout, stderr } = spawnSync(
      'git',
      ['-C', existsSync(clone) ? clone : dir, ...args],
      { encoding: 'utf8' },
    );
    assert.equal(status, 0, stderr);
    return stdout.trim();
  };
  git('init', '-q', '--bare', 'origin');
  git('clone', '-q', 'origin', 'clone');

  /** Has GitHub remember `pushes` of the branch, which may be gone since. */
  const remembered = (pushes: number): void => {
    const gh = path.join(bin, 'gh');
    writeFileSync(gh, `#!/bin/sh\necho ${pushes}\n`);
    chmodSync(gh, 0o755);
  };
  remembered(0);

  const run = (task: string, target: string) =>
    spawnSync(SCRIPT, [task, BRANCH, target], {
      cwd: clone,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${bin}:${process.env['PATH'] ?? ''}`,
        GITHUB_REPOSITORY: 'someone/somewhere',
      },
    });

  return {
    git,
    remembered,
    /** Has the server answer with `said`, and copies it. */
    keep: (said: string) => {
      writeFileSync(path.join(server, 'ledger'), said);
      return run('keep', `file://${server}`);
    },
    bake: () => run('bake', baked),
    baked: () => readFileSync(baked, 'utf8'),
    commits: () =>
      Number(git('-C', '../origin', 'rev-list', '--count', BRANCH)),
  };
}

describe('cube-ledger.sh', () => {
  it('keeps the ledger on a branch of its own, a commit per change', () => {
    const { keep, commits, git } = stand();
    assert.equal(keep(JSON.stringify([BOX])).status, 0);
    assert.equal(keep(JSON.stringify([BOX])).status, 0);
    assert.equal(commits(), 1);
    const later = keep(JSON.stringify([BOX, PURSE]));
    assert.equal(later.status, 0, later.stderr);
    assert.equal(commits(), 2);
    assert.equal(
      git('-C', '../origin', 'ls-tree', '--name-only', BRANCH),
      'ledger.json',
    );
  });

  it('leaves the copy alone where the server lost its world or fails', () => {
    const { keep, commits } = stand();
    keep(JSON.stringify([BOX, PURSE]));
    for (const said of ['[]', JSON.stringify([PURSE]), '{"error":"failed"}']) {
      assert.notEqual(keep(said).status, 0);
    }
    assert.equal(commits(), 1);
  });

  it('bakes the copy, without anybody’s balance', () => {
    const { keep, bake, baked } = stand();
    keep(JSON.stringify([BOX, PURSE]));
    assert.equal(bake().status, 0);
    assert.deepEqual(JSON.parse(baked()), [BOX]);
  });

  it('bakes an unchanged world only where there never was a copy', () => {
    const { bake, baked, remembered } = stand();
    assert.equal(bake().status, 0);
    assert.deepEqual(JSON.parse(baked()), []);
    remembered(1);
    const gone = bake();
    assert.notEqual(gone.status, 0);
    assert.match(gone.stderr, /is gone/);
  });

  it('bakes nothing from a copy that does not read', () => {
    const { git, bake } = stand();
    writeFileSync(
      path.join(git('rev-parse', '--show-toplevel'), 'ledger.json'),
      '[{',
    );
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'broken');
    git('push', '-q', 'origin', `HEAD:refs/heads/${BRANCH}`);
    assert.notEqual(bake().status, 0);
  });
});
