import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { freshBrowser, pageOf } from '@/cube/shared/keeping/index.test-only';

import { openAtlas, wallKey } from './store';

const WORLD = 'the-seed';

const room = (x: bigint, y = 0n, n = 5) => ({ n, x, y });
const wall = (x: bigint) => ({ ...room(x), isEast: true });

/** A signed-out player's map, with a wall seen between the first two rooms. */
async function walledOff() {
  const atlas = openAtlas(WORLD, await pageOf(null));
  await atlas.read(5);
  atlas.remember(5, { rooms: [room(0n), room(1n)], walls: [wall(0n)] });
  return atlas;
}

describe('a wall the player walks through', () => {
  beforeEach(() => {
    freshBrowser();
  });

  it('is one gone through from then on, on the next visit too', async () => {
    const atlas = await walledOff();
    atlas.walk(room(0n));
    assert.equal(atlas.floor(5).opened.size, 0);
    atlas.walk(room(1n));
    const through = new Set([wallKey(wall(0n))]);
    assert.deepEqual(atlas.floor(5).opened, through);
    const next = openAtlas(WORLD, await pageOf(null));
    await next.read(5);
    assert.deepEqual(next.floor(5).opened, through);
  });

  it('is found going west as well', async () => {
    const atlas = await walledOff();
    atlas.walk(room(1n));
    atlas.walk(room(0n));
    assert.equal(atlas.floor(5).opened.size, 1);
  });

  it('is none where the map has none, nor where the player came from elsewhere', async () => {
    const atlas = await walledOff();
    atlas.walk(room(2n));
    atlas.walk(room(1n));
    atlas.walk(room(0n, 0n, 6));
    atlas.walk(room(0n));
    atlas.walk(room(1n, 1n));
    atlas.walk(room(1n));
    assert.equal(atlas.floor(5).opened.size, 0);
  });
});
