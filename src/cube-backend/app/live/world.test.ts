import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Asked } from '@/cube/shared/backend-protocol';
import {
  BOX_IN_MATCHES,
  priceOf,
  type Room,
  roomKey,
  taxOf,
} from '@/cube/entities/world';

import {
  BOX_OF_TWO,
  deathIn,
  DEEP,
  FIRST_GIFT,
  idOf,
  light,
  LOT,
  ownerOf,
  standing,
  strike,
  take,
  within,
} from './world.test-kit';

const DAY = 24 * 60 * 60 * 1000;
const ANNA = idOf(1);
const BORIS = idOf(2);

const PRICE = priceOf('room', LOT.n);
const MOUNT = {
  at: { u: 0, v: 0 },
  facing: { u: 1, v: 0 },
  onPost: false,
};
const buy = { do: 'buy', room: '2/1/1', mount: MOUNT } as const;

/** Two dead ends of the planted world, both for sale, that share a corner's floor. */
const CORNERED: readonly [Room, Room] = [
  { n: 12, x: 121n, y: 83n },
  { n: 12, x: 122n, y: 84n },
];
/** The room both open onto, which has one way on. */
const BETWEEN: Room = { n: 12, x: 122n, y: 83n };

const death = deathIn(DEEP);
const TAX = taxOf({ on: 'resurrection' });

/** Does `work` with each of `items` at once. */
const each = async <Item>(
  items: readonly Item[],
  work: (item: Item) => Promise<void>,
): Promise<void> => {
  await Promise.all(items.map(async (item) => work(item)));
};

const free = (count: number) => ({ do: 'free', count }) as const;

describe('saying hello', () => {
  it('welcomes a session, and answers it with a fresh one', async () => {
    const { page, sessionOf, clock } = standing();
    const old = await sessionOf(ANNA);
    clock.now += 29 * DAY;
    const first = page();
    assert.equal(
      await first.ask({ do: 'hello', since: 0, session: old }),
      null,
    );
    const [welcome] = first.news('welcome');
    assert.ok(welcome !== undefined);
    assert.equal(welcome.player, ANNA);
    assert.notEqual(welcome.body, ANNA);
    clock.now += 2 * DAY;
    const stale = page();
    assert.equal(
      await stale.ask({ do: 'hello', since: 0, session: old }),
      'signed-out',
    );
    const { session } = welcome;
    assert.equal(await page().ask({ do: 'hello', since: 0, session }), null);
  });

  it('welcomes nobody by a session it did not seal', async () => {
    const { page, sessionOf } = standing();
    const good = await sessionOf(ANNA);
    const [, mac] = good.split('.');
    const [body] = (await sessionOf(BORIS)).split('.');
    const forged = [
      `${body ?? ''}.${mac ?? ''}`,
      await sessionOf(ANNA, 'another-secret-of-thirty-two-characters'),
      `${good}x`,
      'nonsense',
      '',
    ];
    await each(forged, async (session) => {
      const thief = page();
      assert.equal(
        await thief.ask({ do: 'hello', since: 0, session }),
        'signed-out',
      );
      assert.deepEqual(thief.news('welcome'), []);
      assert.equal(await thief.ask(free(1)), 'signed-out');
    });
  });

  it('lets nobody at all look, and do nothing', async () => {
    const { page } = standing();
    const nobody = page();
    assert.equal(await nobody.ask({ do: 'hello', since: 0 }), null);
    await nobody.stand(LOT);
    const orders: Asked[] = [
      buy,
      take,
      strike,
      light,
      { do: 'go', room: '2/1/1' },
      { do: 'risen' },
      free(1),
    ];
    await each(orders, async (asked) => {
      assert.equal(await nobody.ask(asked), 'signed-out');
    });
  });

  it('tells a page what changed since it last heard, and always its own entry', async () => {
    const { page, signedIn, sessionOf } = standing();
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(take);
    const nobody = page();
    await nobody.ask({ do: 'hello', since: 0 });
    const [all] = nobody.news('entries');
    assert.deepEqual(
      all?.entries.map(({ about }) => about),
      ['find'],
    );
    const back = page();
    const session = await sessionOf(ANNA);
    await back.ask({ do: 'hello', since: 1000, session });
    assert.deepEqual(
      back
        .news('entries')
        .flatMap(({ entries }) => entries.map(({ about }) => about)),
      ['player'],
    );
  });
});

describe('the day’s gift', () => {
  it('is 400 cubles the first time ever, and never so many again', async () => {
    const { signedIn, clock } = standing();
    const first = await signedIn(ANNA);
    const gift = { cubles: FIRST_GIFT, isFirst: true };
    assert.deepEqual(first.news('welcome')[0]?.gift, gift);
    assert.equal(first.balance(), FIRST_GIFT);
    clock.now += 365 * DAY;
    const later = await signedIn(ANNA);
    assert.equal(later.news('welcome')[0]?.gift, undefined);
    assert.equal(later.balance(), FIRST_GIFT);
  });

  it('is 100 the first time on a UTC day after that', async () => {
    const world = standing();
    const { signedIn, clock } = world;
    await ownerOf(world, ANNA, 150);
    const again = await signedIn(ANNA);
    assert.equal(again.news('welcome')[0]?.gift, undefined);
    // Noon to a millisecond short of midnight, and over it.
    clock.now += DAY / 2 - 1;
    assert.equal((await signedIn(ANNA)).balance(), 150);
    clock.now += 1;
    const next = await signedIn(ANNA);
    const gift = { cubles: 100, isFirst: false };
    assert.deepEqual(next.news('welcome')[0]?.gift, gift);
    assert.equal(next.balance(), 250);
  });

  it('leaves nobody with more than 400', async () => {
    const world = standing();
    const { signedIn, clock } = world;
    const box = priceOf('find', DEEP.n, BOX_IN_MATCHES + BOX_OF_TWO.matches);
    const anna = await ownerOf(world, ANNA, 300 + box);
    clock.now += DAY;
    assert.equal((await signedIn(ANNA)).balance(), 300 + box);
    await anna.stand(DEEP);
    await anna.ask(take);
    clock.now += DAY;
    assert.equal((await signedIn(ANNA)).balance(), 400);
  });
});

describe('buying a room', () => {
  it('goes to the one who asked first, and every page hears of it', async () => {
    const { signedIn, page } = standing();
    const [anna, boris, nobody] = [
      await signedIn(ANNA),
      await signedIn(BORIS),
      page(),
    ];
    await nobody.ask({ do: 'hello', since: 0 });
    await each([anna, boris], async (player) => {
      await player.stand(LOT);
      await player.ask(free(PRICE));
    });
    const answers = await Promise.all([anna.ask(buy), boris.ask(buy)]);
    assert.deepEqual(new Set(answers), new Set([null, 'sold']));
    assert.deepEqual(
      new Set([anna.balance(), boris.balance()]),
      new Set([FIRST_GIFT, PRICE + FIRST_GIFT]),
    );
    const [heard] = nobody.news('entries');
    const [sale] = heard?.entries ?? [];
    assert.ok(sale?.about === 'room');
    assert.equal(sale.owner, answers[0] === null ? ANNA : BORIS);
    // The wall the world hangs it on, not the one the page named.
    assert.deepEqual(sale.mount.facing, { u: 0, v: -1 });
    assert.equal(nobody.news('entries').length, 1);
  });

  it('takes a price in full, standing there, for what is on sale', async () => {
    const { signedIn } = standing();
    const anna = await signedIn(ANNA);
    assert.equal(await anna.ask(buy), 'too-far');
    await anna.stand({ n: 2, x: 0n, y: 0n });
    assert.equal(await anna.ask(buy), 'too-far');
    await anna.stand(LOT);
    assert.equal(await anna.ask(buy), 'short');
    await anna.ask(free(PRICE - FIRST_GIFT - 1));
    assert.equal(await anna.ask(buy), 'short');
    assert.equal(anna.balance(), PRICE - 1);
    assert.equal(await anna.ask({ ...buy, room: '2/0/1' }), 'nothing-there');
    await anna.ask(free(1));
    assert.equal(await anna.ask(buy), null);
    assert.equal(anna.balance(), 0);
  });

  it('leaves the rooms beside it to the same player, across a corner and through an opening', async () => {
    const { signedIn } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    const [first, second] = CORNERED;
    await each([anna, boris], async (player) => {
      await player.ask(free(3 * priceOf('room', first.n)));
    });
    const sells = async (to: typeof anna, room: Room) => {
      await to.stand(room);
      return to.ask({ ...buy, room: roomKey(room) });
    };
    assert.equal(await sells(anna, first), null);
    assert.equal(await sells(boris, second), 'nothing-there');
    assert.equal(await sells(anna, second), null);
    assert.equal(await sells(boris, BETWEEN), 'nothing-there');
    assert.equal(await sells(anna, BETWEEN), null);
  });

  it('outlasts the object', async () => {
    const { signedIn, restart } = standing();
    const anna = await signedIn(ANNA);
    await anna.stand(LOT);
    await anna.ask(free(PRICE));
    await anna.ask(buy);
    restart();
    const boris = await signedIn(BORIS);
    await boris.stand(LOT);
    await boris.ask(free(PRICE));
    assert.equal(await boris.ask(buy), 'sold');
  });
});

describe('a death', () => {
  it('stops all a player does until they have risen', async () => {
    const { signedIn, being } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    await anna.stand(DEEP);
    being(({ kill }) => {
      kill(ANNA, death);
      kill(ANNA, { ...death, at: 6 });
    });
    assert.deepEqual(anna.news('death'), [{ news: 'death', death }]);
    assert.equal(await anna.ask(take), 'dead');
    assert.equal(await anna.ask(free(1)), 'dead');
    assert.equal(await anna.ask({ do: 'risen' }), null);
    assert.equal(await anna.ask(take), null);
    assert.deepEqual(boris.news('death'), []);
  });

  it('waits for a player who is away, over a restart, before all else', async () => {
    const { signedIn, being, restart } = standing();
    being(({ kill }) => {
      kill(ANNA, death);
    });
    restart();
    const anna = await signedIn(ANNA);
    assert.deepEqual(anna.told[0], { news: 'death', death });
    await anna.ask({ do: 'risen' });
    assert.deepEqual((await signedIn(ANNA)).news('death'), []);
  });

  it('is taxed once risen from, on every page of the player’s', async () => {
    const { signedIn, being } = standing();
    const [anna, other] = [await signedIn(ANNA), await signedIn(ANNA)];
    being(({ kill }) => {
      kill(ANNA, death);
    });
    assert.equal(anna.balance(), FIRST_GIFT);
    await anna.ask({ do: 'risen' });
    await other.ask({ do: 'risen' });
    const told = { news: 'taxed', on: 'resurrection', price: TAX };
    assert.deepEqual(
      [anna, other].map((page) => page.news('taxed')),
      [[told], [told]],
    );
    assert.equal(other.balance(), FIRST_GIFT - TAX);
  });

  it('is risen from for nothing by whoever is short of the tax', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, TAX - 1);
    world.being(({ kill }) => {
      kill(ANNA, death);
    });
    assert.equal(await anna.ask({ do: 'risen' }), null);
    assert.equal(anna.balance(), TAX - 1);
    assert.deepEqual(anna.news('taxed'), []);
  });
});

describe('the world', () => {
  it('gives cubles for the asking on a preview alone', async () => {
    const { signedIn } = standing({ isLive: true });
    const anna = await signedIn(ANNA);
    assert.equal(await anna.ask(free(5)), 'not-here');
    assert.equal(anna.balance(), FIRST_GIFT);
  });

  it('tells nobody of what was thrown out of, and keeps none of it', async () => {
    const { signedIn, being } = standing();
    const anna = await signedIn(ANNA);
    const heard = anna.told.length;
    assert.throws(() => {
      being(({ settle, kill, show }) => {
        settle(DEEP, 1);
        kill(ANNA, death);
        show({ id: 'being', pose: within(DEEP) });
        throw new Error('stumbled');
      });
    }, /stumbled/);
    assert.equal(anna.told.length, heard);
    assert.deepEqual((await signedIn(ANNA)).news('death'), []);
  });

  it('logs no account', async () => {
    const { signedIn, lines } = standing();
    const anna = await signedIn(ANNA);
    await anna.ask(free(1));
    assert.ok(lines.length > 0);
    assert.ok(!JSON.stringify(lines).includes(ANNA));
  });
});
