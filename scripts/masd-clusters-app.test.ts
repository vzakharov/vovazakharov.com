/**
 * Tests of `pnpm masd:clusters` on the segments of app layers.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { importing, run, type Tree } from './masd-clusters.test-kit.ts';

const LIVE = 'src/cube/app/live';

const WIRING: Tree = {
  'sites/site/app/page.tsx': "export * from '@/cube/app/live';",
  [`${LIVE}/index.ts`]: importing('cube', 'asked'),
  [`${LIVE}/cube.ts`]: importing('asked', 'socket', 'waker'),
  [`${LIVE}/asked.ts`]: 'export const asked = 1;',
  [`${LIVE}/socket.ts`]: importing('log'),
  [`${LIVE}/waker.ts`]: importing('log'),
  [`${LIVE}/log.ts`]: 'export const log = 1;',
};

/** A world and the rules it goes by, in `folder`. */
const rulesIn = (folder: string): Tree => ({
  [`${folder}/world.ts`]: importing('orders', 'gift', 'floor'),
  [`${folder}/orders.ts`]: importing('lots', 'floor'),
  [`${folder}/lots.ts`]: importing('floor'),
  [`${folder}/gift.ts`]: importing('floor'),
  [`${folder}/floor.ts`]: 'export const floor = 1;',
});

/** The wiring over a world entered at `world`, relative to the segment. */
const over = (world: string): Tree => ({
  ...WIRING,
  [`${LIVE}/cube.ts`]: importing('asked', 'socket', 'waker', world),
});

describe('masd:clusters on app segments', () => {
  it('prints rules lying loose under the wiring, and where they go, and fails', () => {
    const { status, stdout } = run({ ...over('world'), ...rulesIn(LIVE) });
    assert.equal(status, 1);
    assert.equal(
      stdout,
      [
        `${LIVE} (11 files)`,
        '  world.ts: 5 files, ΔQ 0.43',
        '    floor.ts',
        '    gift.ts',
        '    lots.ts',
        '    orders.ts',
        '    world.ts',
        '1 of 1 app segments hold a cluster.',
        'An app layer holds wiring alone: move each to the slices below it that its nouns name, by "Cutting a domain into slices" in .claude/rules/masd.md. Where one should stay, ask the operator, and on their yes put "// masd-disable cluster -- <why it stays>" in its root.',
        '',
      ].join('\n'),
    );
  });

  it('prints the same rules in a folder of the segment, behind a barrel or not', () => {
    const rules = rulesIn(`${LIVE}/rules`);
    const open = run({ ...over('rules/world'), ...rules });
    assert.equal(open.status, 1);
    assert.match(open.stdout, /^ {2}rules\/world\.ts: 5 files,/m);
    const behind = run({
      ...over('rules'),
      ...rules,
      [`${LIVE}/rules/index.ts`]: importing('world'),
    });
    assert.equal(behind.status, 1);
    assert.match(behind.stdout, /^ {2}rules\/world\.ts: 5 files,/m);
    assert.match(behind.stdout, /^1 of 1 app segments hold a cluster\.$/m);
  });

  it('prints the same rules under a single file of wiring', () => {
    const { status, stdout } = run({
      'sites/site/app/page.tsx': "export * from '@/cube/app/live';",
      [`${LIVE}/index.ts`]: importing('cube'),
      [`${LIVE}/cube.ts`]: importing('world'),
      ...rulesIn(LIVE),
    });
    assert.equal(status, 1);
    assert.match(stdout, /^ {2}world\.ts: 5 files,/m);
  });

  it('prints what a cluster takes from the rest', () => {
    const { stdout } = run({
      ...over('world'),
      ...rulesIn(LIVE),
      [`${LIVE}/gift.ts`]: importing('floor', 'log'),
    });
    assert.match(
      stdout,
      /^ {4}world\.ts\n {4}it takes from the rest, which goes below with it:\n {6}log\.ts$/m,
    );
  });

  it('passes a segment of wiring alone', () => {
    const { status, stdout } = run(WIRING);
    assert.equal(status, 0, stdout);
    assert.equal(stdout, '0 of 1 app segments hold a cluster.\n');
  });

  it('lets a cluster stay whose root carries the marker', () => {
    const { status, stdout } = run({
      ...over('world'),
      ...rulesIn(LIVE),
      [`${LIVE}/world.ts`]: `// masd-disable cluster -- the operator keeps it here\n${importing('orders', 'gift', 'floor')}`,
      [`${LIVE}/orders.ts`]: `// masd-disable cluster -- likewise\n${importing('lots', 'floor')}`,
    });
    assert.equal(status, 0, stdout);
  });

  it('reads no segment of shared', () => {
    const shared = 'src/cube/shared/live';
    const { status, stdout } = run({
      ...WIRING,
      [`${shared}/index.ts`]: importing('entry', 'other'),
      [`${shared}/entry.ts`]: importing('world', 'other'),
      [`${shared}/other.ts`]: importing('more'),
      [`${shared}/more.ts`]: 'export const more = 1;',
      ...rulesIn(shared),
    });
    assert.equal(status, 0, stdout);
  });
});
