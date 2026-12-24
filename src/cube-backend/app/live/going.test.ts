import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  priceOf,
  type Room,
  type SignMount,
  TELEPORT_TAX,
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

const { home: TAX } = TELEPORT_TAX;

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
  assert.equal(boris.balance(), TAX + 100);
  assert.equal(await anna.ask({ ...go, room: '2/0/0' }), 'not-yours');
  assert.equal(anna.balance(), TAX);
});

it('takes nobody a cuble short, and nobody dead', async () => {
  const world = standing();
  const anna = await owner(world, TAX - 1);
  assert.equal(await anna.ask(go), 'short');
  assert.equal(anna.balance(), TAX - 1);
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

it('tells the beings once where the player is now, at the board of their room', async () => {
  const heard: Array<Parameters<Beings['whereabouts']>> = [];
  const world = standing({
    inhabited: () => ({
      whereabouts: (...where) => {
        heard.push(where);
      },
      parted: nothing,
      isHunted: () => false,
      isStoodBy: () => false,
      sins: () => 0,
      ignite: nothing,
      tick: () => null,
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
        [0.5, 0.5, 0],
      ],
    ],
  );
});

/** A world where the owner of `LOT` has set the mannequin of `ELSEWHERE` alight, and stands there yet. */
async function hunted() {
  const inhabited = beingsIn(sensed(showerIn, SHOWER_FLOOR));
  const world = standing({ inhabited });
  const { at } = await mannequinOn(20);
  world.clock.now = at;
  const anna = await owner(world, 10 * TAX);
  await anna.ask({ do: 'take', room: '20/3/3' });
  await anna.ask({ do: 'strike', box: '20/3/3' });
  assert.equal(
    await anna.ask({ do: 'light', room: '20/3/3', box: '20/3/3' }),
    null,
  );
  return { world, anna };
}

/** Has `anna` be away for a day, and back in `room`; the answer is where the world says they left. */
async function backIn(
  { world, anna }: Awaited<ReturnType<typeof hunted>>,
  room: Room,
) {
  anna.close();
  world.restart();
  world.elapse(24);
  const back = await world.signedIn(ANNA);
  await back.stand(room);
  return { back, left: back.news('welcome')[0]?.left };
}

it('is shut while an avenger stands by, but for a match lit, and asking is no step', async () => {
  const { world, anna } = await hunted();
  const { back } = await backIn({ world, anna }, ELSEWHERE);
  const had = back.balance();
  assert.equal(await back.ask(go), 'stood-by');
  assert.equal(back.balance(), had);
  world.elapse(1);
  assert.deepEqual(back.news('death'), []);
  // Nor is a step anybody's end by the light of a match.
  assert.equal(await back.ask({ do: 'take', room: '20/4/3' }), null);
  assert.equal(await back.ask({ do: 'strike', box: '20/4/3' }), null);
  assert.equal(await back.ask(go), null);
});

it('is open to one hunted from afar, and out of a room of their own', async () => {
  const { world, anna } = await hunted();
  assert.equal(await anna.ask(go), null);
  const { back, left } = await backIn({ world, anna }, LOT);
  assert.equal(left, undefined, 'after nobody on a floor without portals');
  assert.equal(back.news('welcome')[0]?.sins, 1);
  assert.equal(await back.ask(go), null, 'nothing comes in');
});
