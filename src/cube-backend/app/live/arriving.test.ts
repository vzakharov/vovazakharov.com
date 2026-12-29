import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TAX_WAITS } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  priceOf,
  type Room,
  roomKey,
  taxOf,
} from '@/cube/entities/world';

import {
  ANNA,
  FAR,
  FIRST,
  known,
  lands,
  LEFT,
  paidBy,
  stays,
  TAX,
  waited,
} from './arriving.test-kit';
import { deathIn, LOT, MOUNT, ownerOf, standing } from './world.test-kit';

/** What a new page of the same player's has paid for beginning in `room`. */
async function comingTo(world: ReturnType<typeof standing>, room: Room) {
  const { anna, had } = await known(world);
  anna.close();
  const again = await world.signedIn(ANNA);
  await stays(world, again, room);
  return {
    paid: had - (again.balance() ?? 0),
    told: paidBy(again),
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
    const world = standing();
    const { anna, had } = await known(world);
    await anna.stand({ n: 7, x: 4n, y: 4n });
    await stays(world, anna, LEFT);
    assert.equal(anna.balance(), had - TAX);
  });

  it('is taken once, however often the page says so and whatever is said between', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await stays(world, anna, FAR);
    await stays(world, anna, FAR);
    await anna.stand({ ...FAR, x: FAR.x + 1n });
    await stays(world, anna, FAR);
    await anna.ask({
      do: 'hello',
      since: 0,
      session: await world.sessionOf(ANNA),
    });
    await stays(world, anna, FAR);
    const other = await world.signedIn(ANNA);
    await other.arrive(FAR);
    world.restart();
    const later = await world.signedIn(ANNA);
    await stays(world, later, FAR);
    assert.equal(later.balance(), had - TAX);
  });

  it('is nothing at all for whoever is short of it, who arrives all the same', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, TAX - 1);
    await anna.stand(LEFT);
    await stays(world, anna, FAR);
    assert.equal(anna.balance(), TAX - 1);
    assert.deepEqual(anna.news('taxed'), []);
    // They are there: rich now, they pay nothing for being where they were.
    await anna.ask({ do: 'free', count: TAX });
    await stays(world, anna, FAR);
    assert.equal(anna.balance(), 2 * TAX - 1);
    assert.equal(await anna.ask({ do: 'take', room: roomKey(FAR) }), null);
  });

  it('is the least there is where the room is one’s own, as a trip there is', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, 2 * TAX);
    await anna.stand(LEFT);
    await stays(world, anna, LOT);
    assert.equal(anna.balance(), TAX);
    assert.deepEqual(anna.news('taxed'), [
      { news: 'taxed', on: 'teleportation', price: TAX },
    ]);
    await anna.stand(LEFT);
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    assert.equal(anna.balance(), 0);
  });

  it('is taken by where a walk began, not by where it has got to since', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await stays(world, anna, FAR, LEFT);
    assert.equal(anna.balance(), had);
  });
});

describe('the tax on turning up again within the hour', () => {
  const MINUTE_MS = 60_000;

  it('climbs with each paid, up to a most', async () => {
    const world = standing();
    const { anna } = await known(world);
    await stays(world, anna, FAR);
    await stays(world, anna, LEFT);
    await stays(world, anna, FAR);
    await stays(world, anna, LEFT);
    await stays(world, anna, FAR);
    await stays(world, anna, LEFT);
    assert.deepEqual(paidBy(anna), [10, 20, 30, 40, 50, 50]);
  });

  it('forgets each an hour after it, and none for the world’s waking anew', async () => {
    const world = standing();
    const { anna } = await known(world);
    await stays(world, anna, FAR);
    world.clock.now += 30 * MINUTE_MS;
    await stays(world, anna, LEFT);
    world.restart();
    // The first was taken only once it had waited.
    world.clock.now += 30 * MINUTE_MS - 1000 * TAX_WAITS - 1;
    const again = await world.signedIn(ANNA);
    await stays(world, again, FAR);
    world.clock.now += 1;
    await stays(world, again, LEFT);
    world.clock.now += 60 * MINUTE_MS;
    await stays(world, again, FAR);
    assert.deepEqual(paidBy(anna), [10, 20]);
    assert.deepEqual(paidBy(again), [30, 30, 10]);
  });

  it('is as low as ever for a room of one’s own, which has none after it cost more', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, 1000);
    await anna.stand(LEFT);
    await stays(world, anna, FAR);
    await stays(world, anna, LOT);
    await stays(world, anna, LEFT);
    const had = anna.balance() ?? 0;
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    assert.equal(anna.balance(), had - TAX);
    await stays(world, anna, LEFT);
    assert.deepEqual(paidBy(anna), [10, TAX, 20, 30]);
  });

  it('does not climb for one that nobody could pay', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, 25);
    await anna.stand(LEFT);
    await stays(world, anna, FAR);
    await stays(world, anna, LEFT);
    assert.equal(anna.balance(), 15);
    await anna.ask({ do: 'free', count: 5 });
    await stays(world, anna, FAR);
    assert.deepEqual(paidBy(anna), [10, 20]);
    assert.equal(anna.balance(), 0);
  });
});

/** Anna, able to buy two rooms of floor 7, and what a trip of hers there costs. */
async function buyer() {
  const world = standing();
  const { anna } = await known(world);
  await anna.ask({ do: 'free', count: 2 * priceOf('room', 7) + 50 * TAX });
  return {
    buys: async (room: Room): Promise<void> => {
      await anna.stand(room);
      const key = roomKey(room);
      const order = { do: 'buy', room: key, mount: MOUNT } as const;
      assert.equal(await anna.ask(order), null);
    },
    paying: async (room: Room, spot: InRoom): Promise<number> => {
      await stays(world, anna, FAR);
      const had = anna.balance() ?? 0;
      await stays(world, anna, room, room, spot);
      return had - (anna.balance() ?? 0);
    },
  };
}

describe('what is free of the tax', () => {
  it('is coming back to where one left off, or to a few rooms from it', async () => {
    assert.deepEqual(await comingTo(standing(), LEFT), FREE);
    const near: Room = { ...LEFT, x: LEFT.x - 5n, y: LEFT.y + 3n };
    assert.deepEqual(await comingTo(standing(), near), FREE);
  });

  it('is a second page that begins where the first one has them walking', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    const second = await world.signedIn(ANNA);
    await stays(world, second, LEFT);
    assert.equal(anna.balance(), had);
    assert.deepEqual(second.news('owed'), []);
  });

  it('is an address a fall was too quick for, or that was quicker than word of one', async () => {
    const over: Room = { n: 19, x: 150n, y: 150n };
    const under: Room = { n: 21, x: 601n, y: 600n };
    assert.deepEqual(await comingTo(standing(), over), FREE);
    assert.deepEqual(await comingTo(standing(), under), FREE);
  });

  it('is the first place an account is ever seen at', async () => {
    const world = standing();
    const anna = await world.signedIn(ANNA);
    await anna.ask({ do: 'free', count: TAX });
    const had = anna.balance();
    await stays(world, anna, FAR);
    assert.equal(anna.balance(), had);
  });

  it('is the beginning of the game, on floor 1 and on the island', async () => {
    assert.deepEqual(await comingTo(standing(), FIRST), FREE);
    const world = standing();
    const { anna, had } = await known(world);
    await lands(anna);
    waited(world);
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
    await stays(world, page, FAR);
    const session = await world.sessionOf(ANNA);
    await page.ask({ do: 'hello', since: 0, session });
    await page.stand(FAR);
    assert.equal(page.balance(), had);
  });

  it('is a trip to one’s own room once it is paid, and a page opened there after', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, 10 * TAX);
    await anna.stand(LEFT);
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    const had = anna.balance();
    await anna.stand(LOT);
    await stays(world, anna, LOT);
    assert.equal(anna.balance(), had);
  });

  it('climbs for no trip to a corner of the next square that is one’s own room’s floor', async () => {
    const { buys, paying } = await buyer();
    const end: Room = { n: 7, x: 29n, y: 21n };
    await buys(end);
    await buys({ ...end, y: 22n });
    const across: Room = { ...end, x: 30n };
    assert.equal(await paying(across, { u: 0.1, v: 0.9 }), TAX);
    assert.ok((await paying(across, { u: 0.5, v: 0.5 })) > TAX);
  });

  it('climbs for none to a corner that is one’s own for having bought the first room beside it', async () => {
    const { buys, paying } = await buyer();
    const own: Room = { n: 7, x: 32n, y: 21n };
    await buys(own);
    const across: Room = { ...own, x: 31n };
    assert.equal(await paying(across, { u: 0.9, v: 0.1 }), TAX);
    assert.ok((await paying(across, { u: 0.5, v: 0.5 })) > TAX);
  });

  it('is rising after a death, wherever that is', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    world.being((reach) => {
      reach.kill(ANNA, deathIn(LEFT));
    });
    // Nor is a page taxed that is opened on a death yet to be watched.
    await stays(world, anna, FAR);
    await anna.ask({ do: 'risen' });
    await anna.stand(FAR);
    assert.equal(anna.balance(), had - taxOf({ on: 'resurrection' }));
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
    await stays(world, again, twice);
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
    await stays(world, again, run.at(-1) ?? room);
    assert.equal(again.balance(), had);
  });
});
