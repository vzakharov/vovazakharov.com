import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  fareOf,
  priceOf,
  type Room,
  type SignMount,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { type Beings, beingsIn, sensed } from '@/cube-backend/features/beings';

import { idOf, mannequinOn, standing, within } from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** The planted world's one room for sale on floor 2, its board in the middle of its east wall. */
const LOT: Room = { n: 2, x: 1n, y: 1n };
const MOUNT: SignMount = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};
const ELSEWHERE: Room = { n: 20, x: 3n, y: 3n };
const go = { do: 'go', room: '2/1/1' } as const;
const FARE = fareOf(2);

const nothing = (): void => undefined;

/** Signs in a player who buys `LOT` and walks off, `extra` cubles left. */
async function owner({ signedIn }: ReturnType<typeof standing>, extra: number) {
  const anna = await signedIn(ANNA);
  await anna.stand(LOT);
  await anna.ask({ do: 'free', count: priceOf(2) - 100 + extra });
  assert.equal(
    await anna.ask({ do: 'buy', room: '2/1/1', mount: MOUNT }),
    null,
  );
  await anna.stand(ELSEWHERE);
  return anna;
}

it('takes the fare each time, from wherever the player is', async () => {
  const anna = await owner(standing(), 2 * FARE + 7);
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), FARE + 7);
  await anna.stand({ n: 7, x: 5n, y: 5n });
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), 7);
});

it('takes nobody to a room that is not theirs, nor a fare for it', async () => {
  const world = standing();
  const anna = await owner(world, FARE);
  const boris = await world.signedIn(BORIS);
  await boris.ask({ do: 'free', count: FARE });
  assert.equal(await boris.ask(go), 'not-yours');
  assert.equal(boris.balance(), FARE + 100);
  assert.equal(await anna.ask({ ...go, room: '2/0/0' }), 'not-yours');
  assert.equal(anna.balance(), FARE);
});

it('takes nobody a cuble short, and nobody dead', async () => {
  const world = standing();
  const anna = await owner(world, FARE - 1);
  assert.equal(await anna.ask(go), 'short');
  assert.equal(anna.balance(), FARE - 1);
  await anna.ask({ do: 'free', count: 1 });
  const pose = within(ELSEWHERE);
  world.being(({ kill }) => {
    kill(ANNA, { pose, by: pose, at: 5 });
  });
  assert.equal(await anna.ask(go), 'dead');
  await anna.ask({ do: 'risen' });
  assert.equal(await anna.ask(go), null);
  assert.equal(anna.balance(), 0);
});

it('is no fall to the beings, who are told the player went out and came in', async () => {
  const heard: Array<Parameters<Beings['whereabouts']>> = [];
  const world = standing({
    inhabited: () => ({
      whereabouts: (...where) => {
        heard.push(where);
      },
      parted: nothing,
      isHunted: () => false,
      isStoodBy: () => false,
      ignite: nothing,
      tick: () => null,
    }),
  });
  const anna = await owner(world, FARE);
  heard.length = 0;
  await anna.ask(go);
  assert.deepEqual(
    heard.map(([account, { room }, , ashore]) => [account, room, ashore]),
    [
      [ANNA, '2/1/1', true],
      [ANNA, '2/1/1', false],
    ],
  );
});

it('is open while a hunter is on its way, and shut once it stands by', async () => {
  const inhabited = beingsIn(await sensed(showerIn, SHOWER_FLOOR));
  const world = standing({ inhabited });
  const { at } = await mannequinOn(20);
  world.clock.now = at;
  const anna = await owner(world, 10 * FARE);
  await anna.ask({ do: 'take', room: '20/3/3' });
  await anna.ask({ do: 'strike' });
  assert.equal(await anna.ask({ do: 'light', room: '20/3/3' }), null);
  assert.equal(await anna.ask(go), null);

  anna.close();
  world.restart();
  world.elapse(24);
  const back = await world.signedIn(ANNA);
  const left = back.news('welcome')[0]?.left;
  assert.equal(left?.room, '2/1/1', 'told of the room they went to');
  assert.deepEqual([left.u, left.v, left.yaw], [0.5, 0.5, 0], 'at its board');
  await back.stand(LOT);
  const had = back.balance();
  assert.equal(await back.ask(go), 'stood-by');
  assert.equal(back.balance(), had);
  world.elapse(1);
  assert.deepEqual(back.news('death'), [], 'asking is no step');
});
