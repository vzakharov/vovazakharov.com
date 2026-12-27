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
  atlas.remember(5, {
    rooms: [room(0n), room(1n)],
    walls: [wall(0n)],
    crossed: [],
  });
  return atlas;
}

describe('the ways between rooms a map keeps', () => {
  beforeEach(() => {
    freshBrowser();
  });

  it('has those a look went through, on the next visit too', async () => {
    const atlas = await walledOff();
    atlas.remember(5, { rooms: [room(2n)], walls: [], crossed: [wall(1n)] });
    const crossed = new Set([wallKey(wall(1n))]);
    assert.deepEqual(atlas.floor(5).crossed, crossed);
    const next = openAtlas(WORLD, await pageOf(null));
    await next.read(5);
    assert.deepEqual(next.floor(5).crossed, crossed);
    assert.equal(next.floor(5).walls.size, 1, 'a way is no wall met');
  });

  it('has those walked, whichever way and whatever wall was seen there', async () => {
    const atlas = await walledOff();
    atlas.walk(room(2n));
    atlas.walk(room(1n));
    atlas.walk(room(0n));
    assert.deepEqual(
      atlas.floor(5).crossed,
      new Set([wall(1n), wall(0n)].map((way) => wallKey(way))),
    );
  });

  it('has none where the player came from another floor, or from afar', async () => {
    const atlas = await walledOff();
    atlas.walk(room(0n, 0n, 6));
    atlas.walk(room(0n));
    atlas.walk(room(1n, 1n));
    atlas.walk(room(3n, 1n));
    assert.equal(atlas.floor(5).crossed.size, 0);
  });
});
