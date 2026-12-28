import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Lots } from '@/cube/entities/world';

import { boughtFrom } from './bought';

const ME = 'me';
const MOUNT = { at: { u: 1, v: 0.5 }, facing: { u: -1, v: 0 }, onPost: false };

/** The rooms of `owners`, by key, as `viewer` sees them. */
const lotsOf = (
  owners: Record<string, string>,
  viewer: string | null = ME,
): Lots => ({
  viewer,
  sold: new Map(
    Object.entries(owners).map(([key, owner]) => [
      key,
      { mount: MOUNT, owner },
    ]),
  ),
});

describe('the rooms bought', () => {
  it('are given floor by floor, each with whose it is', () => {
    const lots = lotsOf({ '6/1/2': ME, '6/3/4': 'them', '7/5/6': ME });
    const on = boughtFrom(() => lots);
    assert.deepEqual(on(6), [
      { x: 1n, y: 2n, owner: ME, isOwn: true },
      { x: 3n, y: 4n, owner: 'them', isOwn: false },
    ]);
    assert.deepEqual(on(7), [{ x: 5n, y: 6n, owner: ME, isOwn: true }]);
    assert.deepEqual(on(8), []);
  });

  it('are nobody’s own where nobody is signed in', () => {
    const lots = lotsOf({ '6/1/2': ME }, null);
    assert.deepEqual(boughtFrom(() => lots)(6), [
      { x: 1n, y: 2n, owner: ME, isOwn: false },
    ]);
  });

  it('take in a purchase at the next look, and are sorted once until then', () => {
    let lots = lotsOf({ '6/1/2': 'them' });
    const on = boughtFrom(() => lots);
    const before = on(6);
    assert.equal(on(6), before);
    lots = lotsOf({ '6/1/2': 'them', '6/3/4': ME });
    assert.deepEqual(on(6), [
      ...before,
      { x: 3n, y: 4n, owner: ME, isOwn: true },
    ]);
  });
});
