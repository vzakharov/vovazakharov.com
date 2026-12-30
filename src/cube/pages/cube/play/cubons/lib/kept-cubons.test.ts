import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Cubon } from '@/cube/shared/backend-protocol';

import { refusing, storageOf } from '../../../start/index.test-only';
import { cubonsUntold, openKeptCubons } from './kept-cubons';

const A: Cubon = { id: 'run-0', passed: 0 };
const B: Cubon = { id: 'run-1', passed: 3 };

/** A page of `player`'s on `storage`, and which of their cubons it has to tell them of. */
function pageOn(storage: Parameters<typeof openKeptCubons>[0], player = 'me') {
  const kept = openKeptCubons(storage, () => player);
  const untold = (...cubons: Cubon[]) => cubonsUntold(cubons, kept.kept());
  return { ...kept, untold };
}

describe('which cubons a player is told they have', () => {
  it('is each one once, on whatever page of their browser', () => {
    const storage = storageOf();
    const page = pageOn(() => storage);
    assert.deepEqual(page.untold(A), [A]);
    page.tell([A]);
    assert.deepEqual(page.untold(A, B), [B]);
    assert.deepEqual(pageOn(() => storage).untold(A, B), [B]);
    assert.deepEqual(pageOn(() => storage, 'another').untold(A), [A]);
  });

  it('is one that has come back as any other', () => {
    const { tell, untold } = pageOn(() => storageOf());
    tell([A]);
    assert.equal(untold({ ...A, passed: 2 }).length, 1);
  });

  it('lasts until the page closes where the browser keeps nothing, and goes with the player', () => {
    const { tell, untold } = pageOn(refusing);
    tell([A]);
    assert.deepEqual(untold(A), []);
    const storage = storageOf({ 'cube.cubons/me': 'not JSON', other: 'x' });
    const page = pageOn(() => storage);
    assert.deepEqual(page.untold(A), [A]);
    page.tell([A]);
    page.forget('me');
    assert.deepEqual([...storage.held.keys()], ['other']);
    assert.deepEqual(page.untold(A), [A]);
  });
});
