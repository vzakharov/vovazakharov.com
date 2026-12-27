import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { freshBrowser, pageOf } from '@/cube/shared/keeping/index.test-only';

import { placeOf, wallKey } from '../model/found';
import type { Plan } from '../model/remade';
import { type Atlas, openAtlas } from './store';

const WORLD = 'the-seed';
const BEFORE = 'the-seed-before';

const room = (x: bigint, y = 0n, n = 5) => ({ n, x, y });
const wall = (x: bigint) => ({ ...room(x), isEast: true });

/** One corridor along each floor, a wall across it east of the third room and no door. */
const CORRIDORS: Plan = {
  isOpenEast: (_, x) => x !== 2n,
  isOpenSouth: () => false,
  isDoor: () => false,
  isPortal: () => false,
};

/** The map a page signed out has, of the maze as it stands or `inOld`, the one before. */
const mapOf = async (inOld = false): Promise<Atlas> =>
  openAtlas(inOld ? [BEFORE] : [WORLD, BEFORE], CORRIDORS, await pageOf(null));

/** A signed-out player's map, with a wall seen between the first two rooms. */
async function walledOff() {
  const atlas = await mapOf();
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
    const next = await mapOf();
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

/** The first room stood in, and the four past it seen. */
async function walkedBefore() {
  const old = await mapOf(true);
  await old.read(5);
  old.remember(5, {
    rooms: [0n, 1n, 2n, 3n, 4n].map((x) => room(x)),
    walls: [wall(1n)],
    crossed: [],
  });
  old.walk(room(0n));
  const atlas = await mapOf();
  await atlas.read(5);
  return atlas;
}

describe('a map made before the maze was as it is', () => {
  beforeEach(() => {
    freshBrowser();
  });

  it('comes in once the walls about it are laid, as they are now', async () => {
    const atlas = await walkedBefore();
    assert.equal(atlas.floor(5).rooms.size, 0);
    assert.equal(
      atlas.carry(5, () => false),
      false,
    );
    assert.equal(atlas.floor(5).rooms.size, 0);
    assert.equal(
      atlas.carry(5, () => true),
      true,
    );
    const { rooms, walked, walls, crossed } = atlas.floor(5);
    assert.deepEqual([...walked], [placeOf(room(0n))]);
    assert.deepEqual(
      [...rooms.keys()],
      [0n, 1n, 2n].map((x) => placeOf(room(x))),
    );
    assert.ok(walls.has(wallKey(wall(2n))));
    assert.ok(!walls.has(wallKey(wall(1n))));
    assert.deepEqual(
      crossed,
      new Set([wall(0n), wall(1n)].map((way) => wallKey(way))),
    );
  });

  it('comes in once', async () => {
    const atlas = await walkedBefore();
    atlas.carry(5, () => true);
    const next = await mapOf();
    await next.read(5);
    assert.equal(
      next.carry(5, () => false),
      true,
    );
    assert.equal(next.floor(5).rooms.size, 3);
  });

  it('comes in from what another browser packed, too', async () => {
    const packed = await (await walkedBefore()).export();
    freshBrowser();
    const atlas = await mapOf();
    await atlas.read(5);
    await atlas.import(packed);
    await atlas.read(5);
    assert.equal(
      atlas.carry(5, () => true),
      true,
    );
    assert.equal(atlas.floor(5).rooms.size, 3);
  });
});
