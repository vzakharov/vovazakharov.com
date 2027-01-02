/**
 * Which rehearsals a change picks, over a small tree with a page, a Worker and
 * three rehearsals, and whether the subjects named for the real ones hold.
 */

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';
import { z } from 'zod';

import { needingCard, rehearsals, SUBJECTS } from './lib/rehearsals.ts';
import { tree } from './lib/test-reach.ts';
import { git, innerEnv, repo, type Tree } from './test-selection.test-kit.ts';

// test-reads: scripts/rehearsals-affected.ts
// test-reads: **/.gitignore -- git opens them to list the repository's files

const SCRIPT = path.resolve(import.meta.dirname, 'rehearsals-affected.ts');

const played = (name: string) => `src/cube-backend/scripts/rehearse-${name}.ts`;
const MANIFEST = {
  scripts: Object.fromEntries(
    ['arcade', 'attack', 'score'].map((name) => [
      `rehearse:${name}`,
      `scripts/in-site.sh vova tsx ${played(name)}`,
    ]),
  ),
  dependencies: { a: '1' },
};
const WORKFLOW = '.github/workflows/rehearsals.yml';
const RIG = 'src/cube-backend/scripts/lib/rehearsal-rig.ts';

const BASE: Tree = {
  'package.json': JSON.stringify(MANIFEST),
  'src/masd.json': JSON.stringify({
    gpu: [],
    arcade: [],
    cube: ['gpu', 'arcade'],
    'cube-backend': ['cube'],
    island: [],
  }),
  [WORKFLOW]: 'env:\n  SLOW: attack score\n',
  'sites/vova/app/(game)/layout.tsx': 'export {};\n',
  'sites/vova/app/(game)/cube/page.tsx':
    "import '@/cube/pages/cube/page';\nimport '@/arcade/game';\n",
  'sites/vova/app/(game)/cube/arcade/page.tsx': "import '@/arcade/alone';\n",
  'src/cube/pages/cube/page.ts':
    "new Worker(new URL('page-worker.ts', import.meta.url));\n",
  'src/cube/pages/cube/page-worker.ts': 'export const ahead = 1;\n',
  'src/cube/pages/creatures/page.ts': 'export const apart = 1;\n',
  'src/arcade/game.ts': 'export const game = 1;\n',
  'src/gpu/hash.wgsl': 'fn hash() {}\n',
  'src/island/sea.wgsl': 'fn sea() {}\n',
  [RIG]: 'export const rig = 1;\n',
  'src/cube-backend/features/beings/hunt.ts': 'export const hunt = 1;\n',
  'src/cube-backend/scripts/lib/rehearsal-worker.ts':
    "import '../../features/beings/hunt';\n",
  [played('arcade')]: "import './lib/rehearsal-rig';\n",
  [played('attack')]: "import './lib/rehearsal-rig';\n",
  [played('score')]: "import './lib/rehearsal-rig';\n",
  'src/arcade/alone.ts': 'export const alone = 1;\n',
};

const ALL = ['arcade', 'attack', 'score'];

const answerSchema = z.object({
  affected: z.array(z.string()),
  onCard: z.array(z.string()),
});

/** What the script picks once `branch` has changed `BASE`. */
function picked(branch: Tree, args: string[] = []): string[] {
  const out = execFileSync('node', [SCRIPT, '--json', ...args], {
    cwd: repo(BASE, branch),
    encoding: 'utf8',
    env: innerEnv(),
  });
  const { affected, onCard } = answerSchema.parse(JSON.parse(out));
  assert.deepEqual(onCard, ['attack', 'score']);
  return affected.toSorted();
}

const CASES: Record<string, { branch: Tree; picks: string[] }> = {
  'all, by a change to the rig': {
    branch: { [RIG]: 'export const rig = 2;\n' },
    picks: ALL,
  },
  'one, by a change to its own script': {
    branch: { [played('attack')]: 'export {};\n' },
    picks: ['attack'],
  },
  'all, by the page’s code under no subject': {
    branch: { 'src/cube/pages/cube/page.ts': 'export {};\n' },
    picks: ALL,
  },
  'all, by a web worker of the page’s': {
    branch: { 'src/cube/pages/cube/page-worker.ts': 'export {};\n' },
    picks: ALL,
  },
  'those a subject names, by code of the page’s': {
    branch: { 'src/arcade/game.ts': 'export const game = 2;\n' },
    picks: ['arcade', 'score'],
  },
  'those a subject names, by code of the Worker’s': {
    branch: { 'src/cube-backend/features/beings/hunt.ts': 'export {};\n' },
    picks: ['attack'],
  },
  'the one that opens the page, by what that page alone shows': {
    branch: { 'src/arcade/alone.ts': 'export const alone = 2;\n' },
    picks: ['score'],
  },
  'all, by a shader of an app the cube is made of': {
    branch: { 'src/gpu/hash.wgsl': 'fn hash() { }\n' },
    picks: ALL,
  },
  'all, by a new package': {
    branch: {
      'package.json': JSON.stringify({ ...MANIFEST, dependencies: {} }),
    },
    picks: ALL,
  },
  'none, by a new script': {
    branch: {
      'package.json': JSON.stringify({
        ...MANIFEST,
        scripts: { ...MANIFEST.scripts, build: 'next build' },
      }),
    },
    picks: [],
  },
  'none, by a comment': {
    branch: { 'src/arcade/game.ts': '// Fun.\nexport const game = 1;\n' },
    picks: [],
  },
  'none, by a type': {
    branch: {
      'src/arcade/game.ts':
        'export type Game = number;\nexport const game: Game = 1;\n',
    },
    picks: [],
  },
  'none, by another app, another page or a doc': {
    branch: {
      'src/island/sea.wgsl': 'fn sea() { }\n',
      'src/cube/pages/creatures/page.ts': 'export {};\n',
      'README.md': 'Hello.\n',
    },
    picks: [],
  },
};

describe('the rehearsals picked', () => {
  for (const [name, { branch, picks }] of Object.entries(CASES))
    it(name, () => {
      assert.deepEqual(picked(branch), picks);
    });

  it('goes by the commit it is given', () => {
    const dir = repo(BASE, { [RIG]: 'export const rig = 2;\n' });
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'merge');
    const run = (base: string) =>
      spawnSync('node', [SCRIPT, '--base', base], {
        cwd: dir,
        encoding: 'utf8',
        env: innerEnv(),
      }).stdout;
    assert.match(run('HEAD'), /can affect 0 of 3[^]*Not affected: arcade/);
    assert.match(run('HEAD~1'), /can affect 3 of 3[^]*attack <- \S+rig\.ts/);
  });
});

// test-reads: src/** package.json .github/workflows/rehearsals.yml -- the real ones
describe('the real rehearsals', () => {
  const names = new Set(rehearsals().keys());

  it('are the only ones a subject or the workflow names', () => {
    const named = [...Object.values(SUBJECTS).flat(), ...needingCard()];
    assert.deepEqual(
      named.filter((name) => !names.has(name)),
      [],
    );
  });

  it('have subjects that are there', () => {
    const gone = Object.keys(SUBJECTS).filter(
      (directory) => !tree.values().some((file) => file.startsWith(directory)),
    );
    assert.deepEqual(gone, []);
  });
});
