import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isTaxWaived,
  priceOf,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import {
  ANNA,
  FAR,
  known,
  lands,
  LEFT,
  paidBy,
  stays,
  TAX,
  waited,
} from './arriving.test-kit';
import {
  deathIn,
  LOT,
  MOUNT,
  ownerOf,
  type Page,
  standing,
  within,
} from './world.test-kit';

const SECOND = 1000;

/** The tax `page` was told last that it is to pay; undefined where it never was. */
const owedBy = (page: Page) => page.news('owed').at(-1)?.owed;

describe('the time to go back before the tax is taken', () => {
  it('is told of at once, with the price and the place gone back to', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    assert.deepEqual(owedBy(anna), {
      on: 'teleportation',
      price: TAX,
      waitsMs: 10 * SECOND,
      back: within(LEFT),
    });
    world.clock.now += 10 * SECOND - 1;
    await anna.stand({ ...FAR, x: FAR.x + 1n });
    assert.equal(anna.balance(), had);
    world.clock.now += 1;
    await anna.stand(FAR);
    assert.equal(anna.balance(), had - TAX);
    assert.deepEqual(paidBy(anna), [TAX]);
  });

  it('has whoever goes back be where they were, for nothing', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    assert.equal(await anna.ask({ do: 'back' }), null);
    assert.equal(owedBy(anna), null);
    waited(world);
    assert.equal(anna.balance(), had);
    // Known there, they have a page opened there free, and one opened anywhere else costs what the first does.
    anna.close();
    const again = await world.signedIn(ANNA);
    await again.arrive(LEFT);
    assert.equal(owedBy(again), undefined);
    await again.arrive(FAR);
    assert.equal(owedBy(again)?.price, TAX);
  });

  it('is over once the tax is taken, and is none where none is owed', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    assert.equal(await anna.ask({ do: 'back' }), 'nothing-there');
    await stays(world, anna, FAR);
    assert.equal(await anna.ask({ do: 'back' }), 'nothing-there');
    assert.equal(anna.balance(), had - TAX);
  });

  it('ends for nothing on a step back in the browser too', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    await anna.arrive({ ...LEFT, y: LEFT.y + 1n });
    assert.equal(owedBy(anna), null);
    waited(world);
    assert.equal(anna.balance(), had);
  });

  it('ends at once where they turn up somewhere else again, which is owed for next', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    const third: Room = { n: 9, x: 40n, y: 40n };
    await anna.arrive(third);
    assert.equal(anna.balance(), had - TAX);
    assert.deepEqual(owedBy(anna)?.back, within(FAR));
    waited(world);
    assert.deepEqual(paidBy(anna), [10, 20]);
  });

  it('ends at once where they do anything there, but not where it is refused them', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    assert.notEqual(await anna.ask({ do: 'take', room: roomKey(LEFT) }), null);
    assert.equal(anna.balance(), had);
    assert.equal(await anna.ask({ do: 'take', room: roomKey(FAR) }), null);
    assert.deepEqual(paidBy(anna), [TAX]);
    assert.equal(await anna.ask({ do: 'back' }), 'nothing-there');
  });

  it('ends for nothing with a purchase beside which it is not worth a word, and takes it with a cheaper one', async () => {
    const buying = async (room: Room) => {
      const world = standing();
      const { anna, had } = await known(world);
      await anna.arrive(room);
      const lot = roomKey(room);
      assert.equal(
        await anna.ask({ do: 'buy', room: lot, mount: MOUNT }),
        null,
      );
      waited(world);
      const price = priceOf('room', room.n);
      const taken = had - (anna.balance() ?? 0) - price;
      return { price, taken, owed: owedBy(anna) };
    };
    const dear = await buying({ n: 9, x: 49n, y: 40n });
    assert.ok(isTaxWaived(dear.price));
    assert.equal(dear.taken, 0);
    assert.equal(dear.owed, null);
    const cheap = await buying(FAR);
    assert.ok(!isTaxWaived(cheap.price));
    assert.equal(cheap.taken, TAX);
  });

  it('ends for nothing where what they do there leaves them short of the tax', async () => {
    const leftOf = async (balance: number) => {
      const world = standing();
      const anna = await ownerOf(world, ANNA, balance);
      await anna.stand(LEFT);
      await anna.arrive(FAR);
      assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
      return anna.balance();
    };
    // The trip to a room of one's own costs what the tax does.
    assert.equal(await leftOf(2 * TAX), 0);
    assert.equal(await leftOf(2 * TAX - 1), TAX - 1);
  });

  it('goes on while the page is shut, and is told of to one opened meanwhile', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    await anna.arrive(FAR);
    anna.close();
    world.clock.now += 4 * SECOND;
    const again = await world.signedIn(ANNA);
    assert.equal(owedBy(again)?.waitsMs, 6 * SECOND);
    again.close();
    waited(world);
    const later = await world.signedIn(ANNA);
    assert.equal(owedBy(later), undefined);
    assert.equal(later.balance(), had - TAX);
  });

  it('is off with a death', async () => {
    const world = standing();
    const { anna } = await known(world);
    await anna.arrive(FAR);
    world.being((reach) => {
      reach.kill(ANNA, deathIn(FAR));
    });
    await anna.ask({ do: 'risen' });
    waited(world);
    assert.deepEqual(
      anna.news('taxed').filter(({ on }) => on === 'teleportation'),
      [],
    );
  });

  it('leads whoever was on the island back onto it', async () => {
    const world = standing();
    const { anna } = await known(world);
    await lands(anna);
    await anna.arrive(FAR);
    assert.equal(owedBy(anna)?.back, null);
  });
});
