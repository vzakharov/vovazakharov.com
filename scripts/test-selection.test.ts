/**
 * What the selection picks, over one small tree with a test for each way a
 * change can reach one. Each case changes that tree and names every test the
 * branch then reaches.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  picked,
  repo,
  run,
  type Tree,
  write,
} from './test-selection.test-kit.ts';

const ALONE = 'src/alone.test.ts';
const BESIDE = 'src/app/leaf.test.ts';
const DATA = 'src/app/data.test.ts';
const FAR = 'src/far/far.test.ts';
const GLOBBED = 'src/globbed.test.ts';
const LAZY = 'src/app/lazy.test.ts';
const SPAWNING = 'scripts/check.test.ts';
const TYPED = 'src/typed.test.ts';

const MANIFEST = { scripts: { build: 'next build' }, dependencies: { a: '1' } };

const BASE: Tree = {
  'package.json': JSON.stringify(MANIFEST),
  'src/app/leaf.ts': 'export const leaf = 1;\nexport type Leaf = 1;\n',
  'src/app/index.ts': "export { leaf } from './leaf';\n",
  'src/far/middle.ts':
    "import { leaf } from '@/app';\nexport const more = leaf + 1;\n",
  'src/app/data.json': '[1]',
  'scripts/check.ts': "import './lib/rules.ts';\n",
  'scripts/lib/rules.ts': 'export const rules = 1;\n',
  'docs/guide/intro.md': 'Hello.\n',
  [ALONE]: 'export {};\n',
  [BESIDE]: "import { leaf } from './leaf';\n",
  [DATA]: "import data from './data.json' with { type: 'json' };\n",
  // Behind the alias, a barrel and a second hop.
  [FAR]: "import { more } from './middle.ts';\n",
  [GLOBBED]:
    "import fs from 'node:fs';\n// test-reads: docs/**/*.md -- the guide\n",
  [LAZY]: "const { leaf } = await import('./leaf.ts');\n",
  [SPAWNING]:
    "import { spawnSync } from 'node:child_process';\n// test-reads: scripts/check.ts\n",
  [TYPED]: "import type { Leaf } from './app/leaf';\n",
};

/** The picked tests are fixtures, not to be run: a shard past the last file is empty. */
const NOTHING_RUN = { TEST_SHARD: '99/99' };

/** The run over `BASE`, `more` of it added, once `branch` has changed it. */
const select = async (branch: Tree, more: Tree = {}) =>
  run(
    repo({ ...BASE, ...more }, branch),
    'scripts/test-changed.sh',
    [],
    NOTHING_RUN,
  );

const affected = async (dir: string) =>
  run(dir, 'scripts/vet-test.sh', ['affected'], NOTHING_RUN);

type Case = { branch: Tree; more?: Tree; picks: string[] };

const CASES: Record<string, Case> = {
  'follows imports through the alias, a barrel and `import()`, but no type': {
    branch: { 'src/app/leaf.ts': 'export const leaf = 2;\n' },
    picks: [BESIDE, LAZY, FAR],
  },
  'follows an import of a file that is not code': {
    branch: { 'src/app/data.json': '[2]' },
    picks: [DATA],
  },
  'passes over a change to comments and layout alone': {
    branch: {
      'src/app/leaf.ts':
        '/** The leaf. */\nexport const leaf =\n  1;\n\nexport type Leaf = 1; // so\n',
    },
    picks: [],
  },
  'passes over a change to types alone': {
    branch: {
      'src/app/leaf.ts':
        'export const leaf = 1 as Leaf;\nexport type Leaf = 1 | 2;\n',
      'src/app/index.ts':
        "import type { Leaf } from './leaf';\nexport { leaf } from './leaf';\nexport type Two = [Leaf, Leaf];\n",
      'src/globals.d.ts': 'declare const two: 2;\n',
    },
    more: {
      'src/globals.d.ts': 'declare const one: 1;\n',
      'src/globals.test.ts': "import './globals.d.ts';\n",
    },
    picks: [],
  },
  'picks by an `import type` that comes to load its module': {
    branch: { [TYPED]: "import { type Leaf } from './app/leaf';\n" },
    picks: [TYPED],
  },
  'picks the importer a new file of types takes an import from': {
    branch: { 'src/app.ts': 'export type Leaf = 1;\n' },
    picks: [FAR],
  },
  'picks by a declared script, its types included': {
    branch: {
      'scripts/check.ts': "import './lib/rules.ts';\nexport type Rule = 1;\n",
    },
    picks: [SPAWNING],
  },
  'picks a changed test, and an untracked one': {
    branch: { [ALONE]: 'export const a = 1;\n', 'src/new.test.ts': '' },
    picks: [ALONE, 'src/new.test.ts'],
  },
  'picks the importer a deletion left behind': {
    branch: { 'src/app/leaf.ts': null },
    picks: [BESIDE, LAZY, FAR],
  },
  'reads a rename as both its names': {
    branch: {
      'src/app/data.json': null,
      'src/app/numbers.json': '[1]',
    },
    picks: [DATA],
  },
  'picks the importer a new file takes an import from': {
    branch: { 'src/app.ts': 'export const leaf = 3;\n' },
    picks: [FAR],
  },
  'picks by a declared script, its comments included': {
    branch: { 'scripts/check.ts': "// Now.\nimport './lib/rules.ts';\n" },
    picks: [SPAWNING],
  },
  'follows a declared script through its own imports': {
    branch: { 'scripts/lib/rules.ts': 'export const rules = 2;\n' },
    picks: [SPAWNING],
  },
  'picks by a declared glob, a new file and a deleted one alike': {
    branch: { 'docs/guide/more.md': 'More.\n', 'docs/notes.txt': 'No.\n' },
    picks: [GLOBBED],
  },
  'reads `**` as every file, dot files included': {
    branch: { '.config/new': '' },
    more: {
      'src/all.test.ts': "import 'node:fs';\n// test-reads: **\n",
    },
    picks: ['src/all.test.ts'],
  },
  'always runs a test that can read files and does not say which': {
    branch: { 'README.md': 'Hello.\n' },
    more: {
      'src/reader.ts': "import fs from 'node:fs';\n",
      'src/through.test.ts': "import './reader';\n",
      'src/computed.test.ts': 'await import(process.argv[2]);\n',
    },
    picks: ['src/computed.test.ts', 'src/through.test.ts'],
  },
  'takes a helper’s declaration for the helper alone': {
    branch: { 'data/one.csv': '2' },
    more: {
      'data/one.csv': '1',
      'src/reader.ts': "import 'node:fs';\n// test-reads: data/one.csv\n",
      'src/through.test.ts': "import './reader';\n",
      'src/both.test.ts': "import './reader';\nimport 'node:fs';\n",
      'src/other.ts': "import 'node:fs';\n// test-reads: none -- a cache\n",
      'src/none.test.ts': "import './other';\n",
    },
    picks: ['src/both.test.ts', 'src/through.test.ts'],
  },
  'takes a test’s declaration for all it imports': {
    branch: { 'README.md': 'Hello.\n' },
    more: {
      'src/reader.ts': "import 'node:fs';\n",
      'src/through.test.ts':
        "import './reader';\n// test-reads: none -- a temporary directory\n",
    },
    picks: [],
  },
};

describe('test-selection', { concurrency: true }, () => {
  for (const [name, { branch, more, picks }] of Object.entries(CASES)) {
    it(name, async () => {
      const ran = await select(branch, more);
      assert.equal(ran.status, 0, ran.stderr);
      assert.deepEqual(picked(ran).toSorted(), picks.toSorted());
    });
  }
});

describe('test-selection: a declaration', { concurrency: true }, () => {
  it('fails the run when it matches no file, whatever changed', async () => {
    const ran = await select({ 'scripts/check.ts': null });
    assert.notEqual(ran.status, 0);
    assert.match(ran.stderr, /check\.test\.ts: .* no file: scripts\/check\.ts/);
  });

  it('fails the run when it names nothing', async () => {
    const ran = await select({ [ALONE]: '// test-reads:\n' });
    assert.notEqual(ran.status, 0);
    assert.match(ran.stderr, /alone\.test\.ts: .* write `none`/);
  });
});

describe('test-selection: the ground under every test', () => {
  const SELECTION: Tree = {
    'scripts/test-selection.ts': "import './lib/graph.ts';\n",
    'scripts/lib/graph.ts': 'export const graph = 1;\n',
  };

  for (const [file, text] of Object.entries({
    'pnpm-lock.yaml': 'lockfileVersion: 9\n',
    '.npmrc': 'strict=true\n',
    'tsconfig.json': '{}',
    'package.json': JSON.stringify({ ...MANIFEST, dependencies: { a: '2' } }),
    '.github/workflows/vet.yml': 'on: push\n',
    '.github/actions/setup-toolchain/action.yml': 'name: x\n',
    'scripts/vet-test.sh': 'exit\n',
    'scripts/lib/graph.ts': 'export const graph = 2;\n',
  })) {
    it(`runs everything on a change to ${file}, by hand only what it reaches`, async () => {
      const dir = repo({ ...BASE, ...SELECTION }, {});
      write(dir, { [file]: text });
      const vet = await affected(dir);
      assert.equal(vet.status, 0, vet.stderr);
      assert.ok(
        vet.stderr.includes(`every test runs, since ${file} changed`),
        vet.stderr,
      );

      const hand = await run(dir, 'scripts/test-changed.sh');
      assert.equal(hand.status, 0, hand.stderr);
      assert.deepEqual(picked(hand), []);
      assert.ok(hand.stderr.includes(`${file} changed too`), hand.stderr);
    });
  }

  it('leaves `package.json`’s scripts out of it', async () => {
    const manifest = JSON.stringify({
      ...MANIFEST,
      scripts: { lint: 'eslint' },
    });
    const ran = await affected(repo(BASE, { 'package.json': manifest }));
    assert.equal(ran.status, 0, ran.stderr);
    assert.match(ran.stderr, /reaches 0 of 8 test files/);
  });
});
