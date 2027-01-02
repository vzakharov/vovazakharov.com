import assert from 'node:assert/strict';
import { it } from 'node:test';

import { FIRST_GIFT } from '@/cube/shared/backend-protocol';
import { type Room, taxOf } from '@/cube/entities/world';

import type { Beings } from '@/cube-backend/features/beings';

import {
  burns,
  deathIn,
  DEEP,
  IDLE,
  idOf,
  living,
  LOT,
  mannequinOn,
  ownerOf,
  standing,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** What a trip to a room of one’s own costs. */
const TAX = taxOf({ on: 'teleportation' });
const go = { do: 'go', room: '2/1/1' } as const;

/** A player who owns `LOT` and has walked off to `DEEP`, `left` cubles in hand. */
async function owner(world: ReturnType<typeof standing>, left: number) {
  const anna = await ownerOf(world, ANNA, left);
  await anna.stand(DEEP);
  return anna;
}

it('takes the tax each time, from wherever the player is', async () => {
  const anna = await owner(standing(), 2 * TAX + 7);
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), TAX + 7);
  await anna.stand({ n: 7, x: 5n, y: 5n });
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), 7);
});

it('takes nobody to a room that is not theirs, nor a tax for it', async () => {
  const world = standing();
  const anna = await owner(world, TAX);
  const boris = await world.signedIn(BORIS);
  await boris.ask({ do: 'free', count: TAX });
  assert.equal(await boris.ask(go), 'not-yours');
  assert.equal(boris.balance(), TAX + FIRST_GIFT);
  assert.equal(await anna.ask({ ...go, room: '2/0/0' }), 'not-yours');
  assert.equal(anna.balance(), TAX);
});

it('is free to whoever is short of the tax, and takes none of what they have', async () => {
  const world = standing();
  const anna = await owner(world, TAX - 1);
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), TAX - 1);
  anna.close();
  const [welcome] = (await world.signedIn(ANNA)).news('welcome');
  assert.equal(welcome?.left?.room, go.room);
});

it('takes nobody dead', async () => {
  const world = standing();
  const anna = await owner(world, TAX);
  world.being(({ kill }) => {
    kill(ANNA, deathIn(DEEP));
  });
  assert.equal(await anna.ask(go), 'dead');
  await anna.ask({ do: 'risen' });
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), 0);
});

/** How far in from its opening a room's board hangs. */
const IN = 0.5 - (0.5 - 0.16);

it('tells the beings once where the player is now, at the board of their room', async () => {
  const heard: Array<Parameters<Beings['whereabouts']>> = [];
  const world = standing({
    inhabited: () => ({
      ...IDLE,
      whereabouts: (...where) => {
        heard.push(where);
      },
    }),
  });
  const anna = await owner(world, TAX);
  heard.length = 0;
  await anna.ask(go);
  assert.deepEqual(
    heard.map(([account, { room, u, v, yaw }, , ashore]) => [
      [account, room, ashore],
      [u, v, yaw],
    ]),
    [
      [
        [ANNA, '2/1/1', false],
        // To the south wall, just inside the way in from the west.
        [0.5, 0.5, Math.atan2(1 - 0.5, IN - 0.5)],
      ],
    ],
  );
});

/** A world where the owner of `LOT` has set the mannequin of `DEEP` alight, and stands there yet. */
async function hunted() {
  const world = standing({ inhabited: living });
  const { at } = await mannequinOn(20);
  world.clock.now = at;
  const anna = await owner(world, 10 * TAX);
  await burns(anna);
  return { world, anna };
}

/** Has `anna` be away for a day, and back in `room`; the answer is what the world welcomed them with. */
async function backIn(
  { world, anna }: Awaited<ReturnType<typeof hunted>>,
  room: Room,
) {
  anna.close();
  world.restart();
  world.elapse(24);
  const back = await world.signedIn(ANNA);
  await back.stand(room);
  return { back, welcome: back.news('welcome')[0] };
}

it('is a way out from a revenant that stands by, where a step is none', async () => {
  const [stays, goes] = [await hunted(), await hunted()];
  const { back: doomed } = await backIn(stays, DEEP);
  await doomed.stand(DEEP, 0.7);
  stays.world.elapse(1);
  assert.equal(doomed.news('death').length, 1);
  const { back } = await backIn(goes, DEEP);
  assert.equal(await back.ask(go), null);
  goes.world.elapse(1);
  assert.deepEqual(back.news('death'), []);
});

it('is open to one hunted from afar, and out of a room of their own', async () => {
  const { world, anna } = await hunted();
  assert.equal(await anna.ask(go), null);
  const { back, welcome } = await backIn({ world, anna }, LOT);
  assert.equal(welcome?.left?.room, go.room);
  assert.equal(welcome.isHunted, false, 'nobody on a floor without portals');
  assert.equal(welcome.sins, 1);
  assert.equal(await back.ask(go), null, 'nothing comes in');
});
