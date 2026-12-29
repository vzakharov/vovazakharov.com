/**
 * What `pnpm test` and vet's `tests` do with the tests the selection picks:
 * which they run, which they leave out, and what they do without a merge base.
 * `test-selection.test.ts` covers the picking.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  executed,
  FAILING,
  git,
  named,
  PASSING,
  picked,
  repo,
  run,
  type Tree,
  write,
} from './test-selection.test-kit.ts';

const BY_HAND = 'scripts/test-changed.sh';
const VET = 'scripts/vet-test.sh';

const BASE: Tree = {
  'lib/a.ts': 'export const a = 1;\n',
  'lib/a.test.ts': `import './a';\n${named('a')}`,
  'lib/b.test.ts': named('b'),
  'lib/broken.ts': 'export const broken = 1;\n',
  'lib/broken.test.ts': `import './broken';\n${FAILING}`,
};
const CHANGED: Tree = { 'lib/a.ts': 'export const a = 2;\n' };

const MEADOW = 'src/mushrooms/entities/cap.test.ts';
const WITH_MEADOW: Tree = {
  'lib/a.ts': 'export const a = 1;\n',
  'lib/a.test.ts': `import './a';\n${named('a')}`,
  [MEADOW]: `import '../../../lib/a';\n${named('meadow')}`,
};

describe('what a run executes', { concurrency: true }, () => {
  for (const [script, args] of [
    [BY_HAND, []],
    [VET, ['affected']],
  ] as const) {
    it(`${script} runs the tests the branch reaches and no other`, async () => {
      const ran = await run(repo(BASE, CHANGED), script, args);
      assert.equal(ran.status, 0, ran.stdout);
      assert.deepEqual(executed(ran), ['a']);
    });

    it(`${script} fails when one of them fails`, async () => {
      const dir = repo(BASE, { 'lib/broken.ts': 'export const broken = 2;\n' });
      const ran = await run(dir, script, args);
      assert.notEqual(ran.status, 0);
      assert.deepEqual(picked(ran), ['lib/broken.test.ts']);
    });

    // Handed no file, Node would look for tests itself and run them all.
    it(`${script} passes, running nothing, when the branch reaches none`, async () => {
      const dir = repo(BASE, { 'README.md': 'Hello.\n' });
      const ran = await run(dir, script, args);
      assert.equal(ran.status, 0, ran.stdout);
      assert.deepEqual(executed(ran), []);
    });

    it(`${script} fails when the selection does`, async () => {
      const dir = repo(BASE, { 'lib/b.test.ts': '// test-reads: gone.ts\n' });
      const ran = await run(dir, script, args);
      assert.notEqual(ran.status, 0);
      assert.deepEqual(executed(ran), []);
    });
  }

  it('counts committed and uncommitted work alike', async () => {
    const dir = repo(BASE, CHANGED);
    git(dir, 'commit', '-qam', 'branch work');
    write(dir, { 'lib/new.test.ts': named('new') });
    const ran = await run(dir, BY_HAND);
    assert.equal(ran.status, 0, ran.stdout);
    assert.deepEqual(executed(ran).toSorted(), ['a', 'new']);
  });

  it('takes arguments in place of the selection', async () => {
    const dir = repo(BASE, CHANGED);
    const ran = await run(dir, BY_HAND, ['lib/b.test.ts']);
    assert.equal(ran.status, 0, ran.stdout);
    assert.deepEqual(executed(ran), ['b']);
  });

  it('splits what it picked over the shards, an empty one passing', async () => {
    const dir = repo(BASE, CHANGED);
    const shards = await Promise.all(
      ['1/2', '2/2'].map(async (shard) =>
        run(dir, VET, ['affected'], { TEST_SHARD: shard }),
      ),
    );
    assert.deepEqual(
      shards.map(({ status }) => status),
      [0, 0],
    );
    assert.deepEqual(
      shards.flatMap((ran) => executed(ran)),
      ['a'],
    );
  });
});

describe('a run with no merge base', { concurrency: true }, () => {
  const sound: Tree = { ...BASE, 'lib/broken.test.ts': null };
  const stranded = () => repo(BASE, sound, { noBase: true });

  it('runs every test in vet, and says why', async () => {
    const ran = await run(stranded(), VET, ['affected']);
    assert.equal(ran.status, 0, ran.stderr);
    assert.match(ran.stdout, /no merge base .* every test runs/);
    assert.deepEqual(executed(ran).toSorted(), ['a', 'b']);
  });

  it('fails by hand, naming `pnpm test:all`', async () => {
    const ran = await run(stranded(), BY_HAND);
    assert.equal(ran.status, 1);
    assert.match(ran.stderr, /no merge base.*pnpm test:all/);
  });

  it('takes the one `MERGE_BASE` names', async () => {
    const dir = stranded();
    write(dir, { 'lib/a.ts': 'export const a = 2;\n' });
    const head = git(dir, 'rev-parse', 'HEAD');
    const ran = await run(dir, VET, ['affected'], { MERGE_BASE: head });
    assert.equal(ran.status, 0, ran.stderr);
    assert.deepEqual(executed(ran), ['a']);
  });
});

describe('the mushroom meadow’s tests', { concurrency: true }, () => {
  it('are left out, and counted, until VET_MEADOW=1 asks for them', async () => {
    const dir = repo(WITH_MEADOW, CHANGED);
    const without = await run(dir, VET, ['affected']);
    assert.deepEqual(executed(without), ['a']);
    assert.match(without.stdout, /1 of the meadow's tests are skipped/);

    const asked = await run(dir, VET, ['affected'], { VET_MEADOW: '1' });
    assert.deepEqual(executed(asked).toSorted(), ['a', 'meadow']);
  });

  it('run by hand once the branch changes the game', async () => {
    const outside = await run(repo(WITH_MEADOW, CHANGED), BY_HAND);
    assert.deepEqual(executed(outside), ['a']);

    const game = repo(WITH_MEADOW, { [MEADOW]: PASSING });
    assert.deepEqual(executed(await run(game, BY_HAND)), ['passes']);
  });
});
