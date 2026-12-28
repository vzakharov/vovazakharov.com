/**
 * End-to-end tests for `pnpm masd:clusters`, after `masd-check.test.ts`: each
 * case writes a throwaway tree to the OS temp directory and runs the real script
 * there, which reads everything from its working directory.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const SCRIPT = path.resolve(import.meta.dirname, 'masd-clusters.ts');
const TSX = path.resolve(import.meta.dirname, '../node_modules/.bin/tsx');

/** Fixture files, keyed by path relative to the tree's root. */
type Tree = Record<string, string>;

const SLICE = 'src/app/features/feed';
const ALLOWLIST = 'scripts/masd-clusters-allowlist.json';

/** A file of the slice importing each of `imports`, relative to the slice. */
const importing = (...imports: string[]): string =>
  [
    ...imports.map((file, index) => `import * as m${index} from './${file}';`),
    `export const used = [${imports.map((_, index) => `m${index}`).join(', ')}];`,
  ].join('\n');

function run(tree: Tree): { status: number; stdout: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'masd-clusters-'));
  const files = {
    'sites/site/app/page.tsx': "export * from '@/app/features/feed';",
    ...tree,
  };
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(dir, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  const { error, status, stdout } = spawnSync(TSX, [SCRIPT], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(error, undefined);
  return { status: status ?? -1, stdout };
}

// The slice's door enters two subtrees: `top` with the files only it reaches,
// and `other` with its helper.
const FEED: Tree = {
  [`${SLICE}/index.ts`]: importing('ui/top', 'ui/other'),
  [`${SLICE}/ui/top.ts`]: importing('x', '../model/y'),
  [`${SLICE}/ui/x.ts`]: importing('../model/y'),
  [`${SLICE}/model/y.ts`]: 'export const y = 1;',
  [`${SLICE}/ui/other.ts`]: importing('../lib/z'),
  [`${SLICE}/lib/z.ts`]: 'export const z = 1;',
};

// The same slice with `other` reaching `top`'s model too.
const SHARED_Y: Tree = {
  ...FEED,
  [`${SLICE}/ui/other.ts`]: importing('../lib/z', '../model/y'),
};

describe('masd:clusters', () => {
  it('prints the best subtree and each next one it does not overlap, and fails', () => {
    const { status, stdout } = run(FEED);
    assert.equal(status, 1);
    assert.equal(
      stdout,
      [
        `${SLICE} (6 files)`,
        '  ui/top.ts: 3 files, ΔQ 0.32',
        '    model/y.ts',
        '    ui/top.ts',
        '    ui/x.ts',
        '  ui/other.ts: 2 files, ΔQ 0.21',
        '    lib/z.ts',
        '    ui/other.ts',
        '1 of 1 slices and sub-slices hold a cluster.',
        'Cut each into a sub-slice entered by its root, and what it takes from the rest into a sub-slice of its own unless the rest is nothing more. Where one should stay, ask the operator, and on their yes put "// masd-disable cluster -- <why it stays>" in its root.',
        '',
      ].join('\n'),
    );
  });

  it('prints what a subtree takes from the rest, as the sub-slice below both', () => {
    const { stdout } = run(SHARED_Y);
    assert.match(
      stdout,
      /^ {4}ui\/x\.ts\n {4}it takes from the rest, a sub-slice below both:\n {6}model\/y\.ts$/m,
    );
  });

  it('reports a sub-slice as a unit of its own, and roots none of its files in the parent', () => {
    const TOP = `${SLICE}/top`;
    const { stdout } = run({
      [`${SLICE}/index.ts`]: importing('top', 'ui/other'),
      [`${TOP}/index.ts`]: importing('ui/top', 'ui/side'),
      [`${TOP}/ui/top.ts`]: importing('x', '../model/y'),
      [`${TOP}/ui/x.ts`]: importing('../model/y'),
      [`${TOP}/model/y.ts`]: 'export const y = 1;',
      [`${TOP}/ui/side.ts`]: importing('../lib/q'),
      [`${TOP}/lib/q.ts`]: 'export const q = 1;',
      [`${SLICE}/ui/other.ts`]: importing('../lib/z'),
      [`${SLICE}/lib/z.ts`]: 'export const z = 1;',
    });
    assert.ok(stdout.startsWith(`${TOP} (6 files)\n  ui/top.ts:`), stdout);
    assert.doesNotMatch(stdout, /^ {2}top\//m);
    assert.match(stdout, /^1 of 2 slices and sub-slices hold a cluster\.$/m);
  });

  it('leaves out of a subtree a file the rest of the slice reaches too', () => {
    const { stdout } = run(SHARED_Y);
    assert.match(stdout, /^ {2}ui\/top\.ts: 2 files,/m);
    assert.doesNotMatch(stdout, /^ {4}model\/y\.ts$/m);
  });

  it('drops a cut leaving a thin page, alone or beside a file only the barrel imports', () => {
    const page: Tree = {
      [`${SLICE}/ui/page.ts`]: importing('player'),
      [`${SLICE}/ui/player.ts`]: importing('../model/a', '../model/b'),
      [`${SLICE}/model/a.ts`]: importing('b'),
      [`${SLICE}/model/b.ts`]: 'export const b = 1;',
    };
    const thin = run({
      ...page,
      [`${SLICE}/index.ts`]: importing('ui/page'),
    });
    assert.equal(thin.status, 0, thin.stdout);
    const apart = run({
      ...page,
      [`${SLICE}/index.ts`]: importing('ui/page', 'lib/meta'),
      [`${SLICE}/lib/meta.ts`]: 'export const meta = 1;',
    });
    assert.equal(apart.status, 0, apart.stdout);
  });

  it('finds a cluster beside a file only the barrel imports', () => {
    const { stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/page', 'lib/meta'),
      [`${SLICE}/ui/page.ts`]: importing('frame', 'player'),
      [`${SLICE}/ui/frame.ts`]: 'export const frame = 1;',
      [`${SLICE}/ui/player.ts`]: importing('../model/a', '../model/b'),
      [`${SLICE}/model/a.ts`]: importing('b'),
      [`${SLICE}/model/b.ts`]: 'export const b = 1;',
      [`${SLICE}/lib/meta.ts`]: 'export const meta = 1;',
    });
    assert.match(stdout, /^ {2}ui\/player\.ts: 3 files,/m);
    assert.doesNotMatch(stdout, /^ {2}ui\/page\.ts:/m);
  });

  it('drops a cut leaving one file of its own piece, however big another is', () => {
    const { stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/view', 'ui/paint', 'ui/other'),
      [`${SLICE}/ui/view.ts`]: importing('paint'),
      [`${SLICE}/ui/paint.ts`]: importing('../model/face'),
      [`${SLICE}/model/face.ts`]: 'export const face = 1;',
      [`${SLICE}/ui/other.ts`]: importing('../lib/z'),
      [`${SLICE}/lib/z.ts`]: 'export const z = 1;',
    });
    assert.match(stdout, /^ {2}ui\/other\.ts:/m);
    assert.doesNotMatch(stdout, /^ {2}ui\/paint\.ts:/m);
  });

  it('drops a cut that leaves its own piece in two', () => {
    const { stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/left', 'ui/right'),
      [`${SLICE}/ui/left.ts`]: importing('left-part', 'core'),
      [`${SLICE}/ui/left-part.ts`]: 'export const part = 1;',
      [`${SLICE}/ui/right.ts`]: importing('right-part', 'core'),
      [`${SLICE}/ui/right-part.ts`]: 'export const part = 1;',
      [`${SLICE}/ui/core.ts`]: importing('../model/c'),
      [`${SLICE}/model/c.ts`]: 'export const c = 1;',
    });
    assert.match(stdout, /^ {2}ui\/left\.ts: 2 files,/m);
    assert.doesNotMatch(stdout, /^ {2}ui\/core\.ts:/m);
  });

  it('lets a cluster stay whose root carries the marker', () => {
    const { status, stdout } = run({
      ...FEED,
      [`${SLICE}/ui/top.ts`]: `// masd-disable cluster -- the operator keeps it whole\n${importing('x', '../model/y')}`,
      [`${SLICE}/ui/other.ts`]: `// masd-disable cluster -- likewise\n${importing('../lib/z')}`,
    });
    assert.equal(status, 0, stdout);
  });

  it('passes a listed unit, and still fails one that is not', () => {
    const listed: Tree = {
      ...FEED,
      [ALLOWLIST]: JSON.stringify([SLICE]),
    };
    const { status, stdout } = run(listed);
    assert.equal(status, 0, stdout);
    assert.equal(
      stdout,
      `1 of 1 slices and sub-slices hold a cluster, 1 of them in ${ALLOWLIST}.\n`,
    );
    const both = run({
      ...listed,
      ...Object.fromEntries(
        Object.entries(FEED).map(([file, text]) => [
          file.replace(SLICE, 'src/app/features/other'),
          text,
        ]),
      ),
    });
    assert.equal(both.status, 1);
    assert.match(both.stdout, /^src\/app\/features\/other \(6 files\)$/m);
    assert.doesNotMatch(both.stdout, /^src\/app\/features\/feed /m);
  });

  it('fails an entry whose unit holds no cluster, or is gone', () => {
    const { status, stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/a'),
      [`${SLICE}/ui/a.ts`]: 'export const a = 1;',
      [ALLOWLIST]: JSON.stringify([SLICE, 'src/app/features/gone']),
    });
    assert.equal(status, 1);
    assert.match(stdout, /^src\/app\/features\/feed: holds no cluster/m);
    assert.match(stdout, /^src\/app\/features\/gone: holds no cluster/m);
  });

  it('drops a closure made of whole segments', () => {
    const { stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/top', 'ui/other', 'lib/z'),
      [`${SLICE}/ui/top.ts`]: importing('x'),
      [`${SLICE}/ui/x.ts`]: 'export const x = 1;',
      [`${SLICE}/ui/other.ts`]: importing('../lib/z'),
      [`${SLICE}/lib/z.ts`]: importing('q'),
      [`${SLICE}/lib/q.ts`]: 'export const q = 1;',
    });
    assert.match(stdout, /^ {2}ui\/top\.ts:/m);
    assert.doesNotMatch(stdout, /lib\/z\.ts:/);
  });

  it('reads no test code as part of a slice', () => {
    const { stdout } = run({
      ...FEED,
      [`${SLICE}/index.test-only.ts`]: importing('ui/x'),
      [`${SLICE}/ui/x.test.ts`]: importing('x', 'top'),
    });
    assert.equal(stdout, run(FEED).stdout);
  });

  it('reports a slice with no cluster as none', () => {
    const { status, stdout } = run({
      [`${SLICE}/index.ts`]: importing('ui/a', 'ui/b'),
      [`${SLICE}/ui/a.ts`]: 'export const a = 1;',
      [`${SLICE}/ui/b.ts`]: 'export const b = 1;',
    });
    assert.equal(status, 0);
    assert.equal(stdout, '0 of 1 slices and sub-slices hold a cluster.\n');
  });
});
