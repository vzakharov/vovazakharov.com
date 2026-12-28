import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import type { Seen } from '@/cube/shared/keeping';
import { freshBrowser, pageOf } from '@/cube/shared/keeping/index.test-only';

import { placeOf, sideKey } from '../model/found';
import { type Known, openAtlas } from './store';

const WORLD = 'the-seed';
const BESIDES = 'the-seed-besides';

const room = (x: bigint, y = 0n, n = 5) => ({ n, x, y });
const east = (x: bigint) => ({ ...room(x), isEast: true });
const keysOf = (...sides: Array<ReturnType<typeof east>>) =>
  sides.map((side) => sideKey(side));

/** The map a page signed out has, floor 5 read. */
async function mapOf() {
  const atlas = openAtlas([WORLD, BESIDES], await pageOf(null));
  await atlas.read(5);
  return atlas;
}

/** Floor 5 of the map of a browser that keeps records of `whats`, each of the room `x` along, under `world`. */
async function keptAs(
  whats: ReadonlyArray<[x: number, what: Seen['what']]>,
  world = WORLD,
): Promise<Known> {
  const page = await pageOf(null);
  await page.see(
    whats.map(([x, what]) => ({ world, n: 5, x: String(x), y: '0', what })),
  );
  return (await mapOf()).floor(5);
}

beforeEach(() => {
  freshBrowser();
});

describe('what a map keeps', () => {
  it('has a look’s rooms, sides and doors gone through, on the next visit too', async () => {
    const atlas = await mapOf();
    atlas.remember(5, {
      rooms: [room(0n), room(1n)],
      sides: [east(0n), east(1n)],
      crossed: [east(0n)],
    });
    for (const { floor } of [atlas, await mapOf()]) {
      const { rooms, sides, crossed, walked } = floor(5);
      assert.deepEqual(
        [...rooms.keys()],
        [0n, 1n].map((x) => placeOf(room(x))),
      );
      assert.deepEqual([...sides.keys()], keysOf(east(0n), east(1n)));
      assert.deepEqual([...crossed], keysOf(east(0n)));
      assert.equal(walked.size, 0);
    }
  });

  it('has a door opened as a side looked at', async () => {
    const atlas = await mapOf();
    atlas.open(east(3n));
    const { opened, sides } = atlas.floor(5);
    assert.deepEqual([...opened], keysOf(east(3n)));
    assert.deepEqual([...sides.keys()], keysOf(east(3n)));
  });

  it('has what lies between two rooms walked as looked at, and nothing else about them', async () => {
    const atlas = await mapOf();
    for (const x of [1n, 0n, 4n]) atlas.walk(room(x));
    atlas.walk(room(5n, 0n, 6));
    const { rooms, sides } = atlas.floor(5);
    assert.equal(rooms.size, 3);
    assert.deepEqual([...sides.keys()], keysOf(east(0n)));
  });
});

describe('a map kept before', () => {
  it('has rooms walked as one of today does, what lies between them looked at', async () => {
    const { walked, sides } = await keptAs([
      [0, 'room'],
      [0, 'walked'],
      [1, 'room'],
      [1, 'walked'],
    ]);
    assert.equal(walked.size, 2);
    assert.deepEqual([...sides.keys()], keysOf(east(0n)));
  });

  it('has a portal found as a door opened', async () => {
    const { opened } = await keptAs([[2, 'east-portal']]);
    assert.deepEqual([...opened], keysOf(east(2n)));
  });

  it('has what its world’s other name was given', async () => {
    const { walked } = await keptAs([[7, 'walked']], BESIDES);
    assert.deepEqual([...walked], [placeOf(room(7n))]);
  });

  it('comes in from what another browser packed', async () => {
    await keptAs([
      [0, 'room'],
      [0, 'walked'],
      [0, 'east'],
      [0, 'east-opened'],
    ]);
    const packed = await (await mapOf()).export();
    freshBrowser();
    const atlas = await mapOf();
    assert.deepEqual(await atlas.import(packed), {
      rooms: 1,
      sides: 1,
      opened: 1,
      crossed: 0,
      walked: 1,
    });
    await atlas.read(5);
    assert.deepEqual([...atlas.floor(5).opened], keysOf(east(0n)));
  });
});
