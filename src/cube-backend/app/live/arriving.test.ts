import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  priceOf,
  type Room,
  roomKey,
  type SignMount,
  TELEPORT_TAX,
} from '@/cube/entities/world';

import { idOf, standing, within } from './world.test-kit';

const ANNA = idOf(1);

const LEFT: Room = { n: 20, x: 300n, y: 300n };
const FAR: Room = { n: 20, x: 340n, y: 300n };
const { anywhere: TAX, home: HOME_TAX } = TELEPORT_TAX;

/** A room that is for sale, and the board it is sold by. */
const LOT: Room = { n: 2, x: 1n, y: 1n };
const MOUNT: SignMount = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};

type World = ReturnType<typeof standing>;

/** A player on a page of `world` with `extra` cubles more than the tax, last known in `LEFT`. */
async function known(world: World, extra = 1000) {
  const anna = await world.signedIn(ANNA);
  await anna.stand(LEFT);
  await anna.ask({ do: 'free', count: TAX + extra });
  return { anna, had: anna.balance() ?? 0 };
}

/** A player who owns `LOT`, on a page there, with `left` cubles. */
async function owner(world: World, left: number) {
  const anna = await world.signedIn(ANNA);
  await anna.stand(LOT);
  const count = priceOf(LOT.n) + left - (anna.balance() ?? 0);
  await anna.ask({ do: 'free', count });
  const room = roomKey(LOT);
  assert.equal(await anna.ask({ do: 'buy', room, mount: MOUNT }), null);
  assert.equal(anna.balance(), left);
  return anna;
}

/** What a new page of the same player's has paid for beginning in `room`. */
async function comingTo(world: World, room: Room) {
  const { anna, had } = await known(world);
  anna.close();
  const again = await world.signedIn(ANNA);
  await again.arrive(room);
  return {
    paid: had - (again.balance() ?? 0),
    told: again.news('taxed').map(({ tax }) => tax),
  };
}

const FREE = { paid: 0, told: [] };

describe('the tax on turning up somewhere', () => {
  it('is one sum on every floor, told of to the page that came', async () => {
    assert.deepEqual(await comingTo(standing(), FAR), {
      paid: TAX,
      told: [TAX],
    });
    const deeper: Room = { n: 33, x: 5n, y: 5n };
    assert.deepEqual(await comingTo(standing(), deeper), {
      paid: TAX,
      told: [TAX],
    });
  });

  it('is on a step back in an open page, and on a floor gone to by number', async () => {
    const { anna, had } = await known(standing());
    await anna.stand({ n: 7, x: 4n, y: 4n });
    await anna.arrive(LEFT);
    assert.equal(anna.balance(), had - TAX);
  });

  it('is taken once, however often the page says so and whatever is said between', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    await anna.arrive(FAR);
    await anna.stand({ ...FAR, x: FAR.x + 1n });
    await anna.arrive(FAR);
    await anna.ask({
      do: 'hello',
      since: 0,
      session: await world.sessionOf(ANNA),
    });
    await anna.arrive(FAR);
    const other = await world.signedIn(ANNA);
    await other.arrive(FAR);
    world.restart();
    const later = await world.signedIn(ANNA);
    await later.arrive(FAR);
    assert.equal(later.balance(), had - TAX);
  });

  it('is nothing at all for whoever is short of it, who arrives all the same', async () => {
    const anna = await owner(standing(), TAX - 1);
    await anna.stand(LEFT);
    await anna.arrive(FAR);
    assert.equal(anna.balance(), TAX - 1);
    assert.deepEqual(anna.news('taxed'), []);
    // They are there: rich now, they pay nothing for being where they were.
    await anna.ask({ do: 'free', count: TAX });
    await anna.arrive(FAR);
    assert.equal(anna.balance(), 2 * TAX - 1);
    assert.equal(await anna.ask({ do: 'take', room: roomKey(FAR) }), null);
  });

  it('is halved where the room is one’s own, as a trip there is', async () => {
    const anna = await owner(standing(), 2 * HOME_TAX);
    await anna.stand(LEFT);
    await anna.arrive(LOT);
    assert.equal(anna.balance(), HOME_TAX);
    assert.deepEqual(anna.news('taxed'), [{ news: 'taxed', tax: HOME_TAX }]);
    await anna.stand(LEFT);
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    assert.equal(anna.balance(), 0);
  });

  it('is taken by where a walk began, not by where it has got to since', async () => {
    const { anna, had } = await known(standing());
    await anna.arrive(FAR, LEFT);
    assert.equal(anna.balance(), had);
  });
});

describe('what is free of the tax', () => {
  it('is coming back to where one left off, or to a few rooms from it', async () => {
    assert.deepEqual(await comingTo(standing(), LEFT), FREE);
    const near: Room = { ...LEFT, x: LEFT.x - 5n, y: LEFT.y + 3n };
    assert.deepEqual(await comingTo(standing(), near), FREE);
  });

  it('is an address a fall was too quick for, or that was quicker than word of one', async () => {
    const over: Room = { n: 19, x: 150n, y: 150n };
    const under: Room = { n: 21, x: 601n, y: 600n };
    assert.deepEqual(await comingTo(standing(), over), FREE);
    assert.deepEqual(await comingTo(standing(), under), FREE);
  });

  it('is the first place an account is ever seen at', async () => {
    const anna = await standing().signedIn(ANNA);
    await anna.ask({ do: 'free', count: TAX });
    const had = anna.balance();
    await anna.arrive(FAR);
    assert.equal(anna.balance(), had);
  });

  it('is the beginning of the game, on floor 1 and on the island', async () => {
    const first: Room = { n: 1, x: 0n, y: 0n };
    assert.deepEqual(await comingTo(standing(), first), FREE);
    const { anna, had } = await known(standing());
    await anna.hear(
      JSON.stringify({ pose: within(first), ashore: true, arrived: '1/0/0' }),
    );
    assert.equal(anna.balance(), had);
  });

  it('is walking, falling, a portal, and a socket opened again far from the last', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.stand({ ...LEFT, x: LEFT.x + 1n });
    await anna.stand({ n: 21, x: 602n, y: 600n });
    await anna.stand({ n: 9, x: 3n, y: 3n });
    anna.close();
    const again = await world.signedIn(ANNA);
    await again.stand(FAR);
    assert.equal(again.balance(), had);
  });

  it('is signing in where one walks already', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    anna.close();
    const page = world.page();
    await page.ask({ do: 'hello', since: 0 });
    await page.arrive(FAR);
    const session = await world.sessionOf(ANNA);
    await page.ask({ do: 'hello', since: 0, session });
    await page.stand(FAR);
    assert.equal(page.balance(), had);
  });

  it('is a trip to one’s own room once it is paid, and a page opened there after', async () => {
    const anna = await owner(standing(), 10 * TAX);
    await anna.stand(LEFT);
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    const had = anna.balance();
    await anna.stand(LOT);
    await anna.arrive(LOT);
    assert.equal(anna.balance(), had);
  });

  it('is rising after a death, wherever that is', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    world.being((reach) => {
      reach.kill(ANNA, { pose: within(LEFT), by: within(LEFT), at: 5 });
    });
    // Nor is a page taxed that is opened on a death yet to be watched.
    await anna.arrive(FAR);
    await anna.ask({ do: 'risen' });
    await anna.stand(FAR);
    assert.equal(anna.balance(), had);
  });
});

describe('where a player was last known', () => {
  it('is kept at once on another floor, so a world that wakes anew has them there', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    const fallen: Room = { n: 21, x: 600n, y: 600n };
    await anna.stand(fallen);
    const twice: Room = { n: 22, x: 1200n, y: 1200n };
    await anna.stand(twice);
    world.restart();
    const again = await world.signedIn(ANNA);
    await again.arrive(twice);
    assert.equal(again.balance(), had);
  });

  it('is kept often enough on one floor for a run of rooms to be free', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    // A run, a room side in a second and a half, until just before it is kept anew.
    let room = LEFT;
    await anna.stand({ ...room, y: room.y + 1n });
    world.clock.now += 10_000;
    room = { ...room, y: room.y + 1n };
    const run = Array.from(
      { length: 7 },
      (_, i): Room => ({
        ...room,
        x: room.x + BigInt(i),
      }),
    );
    // Each is heard whole before the next is said, a movement waiting for nothing.
    await Promise.all(
      run.map(async (next) => {
        world.clock.now += 1428;
        await anna.stand(next);
      }),
    );
    world.restart();
    const again = await world.signedIn(ANNA);
    await again.arrive(run.at(-1) ?? room);
    assert.equal(again.balance(), had);
  });
});
