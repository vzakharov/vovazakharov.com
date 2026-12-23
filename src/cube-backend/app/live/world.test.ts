import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Asked, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import {
  fineOf,
  matchPriceOf,
  priceOf,
  type Room,
} from '@/cube/entities/world';

import { idOf, mannequinOn, standing, within } from './world.test-kit';

const DAY = 24 * 60 * 60 * 1000;
const ANNA = idOf(1);
const BORIS = idOf(2);

/** The planted world's one room for sale on floor 2, and the cheapest it goes for. */
const LOT: Room = { n: 2, x: 1n, y: 1n };
const PRICE = priceOf(2);
const MOUNT = {
  at: { u: 0, v: 0 },
  facing: { u: 1, v: 0 },
  onPost: false,
};
const buy = { do: 'buy', room: '2/1/1', mount: MOUNT } as const;

const DEEP: Room = { n: 20, x: 3n, y: 3n };
const take = { do: 'take', room: '20/3/3' } as const;
const light = { do: 'light', room: '20/3/3' } as const;
const strike = { do: 'strike' } as const;
const death = { pose: within(DEEP), by: within(DEEP), at: 5 };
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
      ['matchbox'],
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
  it('is 100 cubles the first time on a UTC day', async () => {
    const { signedIn, clock } = standing();
    const first = await signedIn(ANNA);
    assert.equal(first.news('welcome')[0]?.gift, 100);
    assert.equal(first.balance(), 100);
    const again = await signedIn(ANNA);
    assert.equal(again.news('welcome')[0]?.gift, undefined);
    assert.equal(again.balance(), 100);
    // Noon to a millisecond short of midnight, and over it.
    clock.now += DAY / 2 - 1;
    assert.equal((await signedIn(ANNA)).balance(), 100);
    clock.now += 1;
    assert.equal((await signedIn(ANNA)).balance(), 200);
  });

  it('stops over a balance of 400, and is back at 400', async () => {
    const { signedIn, clock } = standing();
    const anna = await signedIn(ANNA);
    await anna.ask(free(300));
    clock.now += DAY;
    const at400 = await signedIn(ANNA);
    assert.equal(at400.balance(), 500);
    clock.now += DAY;
    const at500 = await signedIn(ANNA);
    assert.equal(at500.news('welcome')[0]?.gift, undefined);
    assert.equal(at500.balance(), 500);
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
      new Set([100, PRICE + 100]),
    );
    const [heard] = nobody.news('entries');
    const [sale] = heard?.entries ?? [];
    assert.ok(sale?.about === 'room');
    assert.equal(sale.owner, answers[0] === null ? ANNA : BORIS);
    // The wall the world hangs it on, not the one the page named.
    assert.deepEqual(sale.mount.at, { u: 1, v: 0.5 });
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
    await anna.ask(free(PRICE - 101));
    assert.equal(await anna.ask(buy), 'short');
    assert.equal(anna.balance(), PRICE - 1);
    assert.equal(await anna.ask({ ...buy, room: '2/0/1' }), 'nothing-there');
    await anna.ask(free(1));
    assert.equal(await anna.ask(buy), null);
    assert.equal(anna.balance(), 0);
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

describe('taking a match', () => {
  it('gives a find to the first of two, and a box with the first match alone', async () => {
    const { signedIn } = standing();
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    await anna.stand(DEEP);
    await boris.stand({ ...DEEP, x: 4n });
    const answers = await Promise.all([anna.ask(take), boris.ask(take)]);
    assert.deepEqual(new Set(answers), new Set(['nothing-there', null]));
    const [taker, other] = answers[0] === null ? [anna, boris] : [boris, anna];
    assert.equal(taker.balance(), 100 - matchPriceOf(20));
    assert.deepEqual(taker.carries(), { matchbox: 1, match: 1 });
    assert.equal(other.balance(), 100);
    assert.equal(await taker.ask({ ...take, room: '20/4/3' }), null);
    assert.deepEqual(taker.carries(), { matchbox: 1, match: 2 });
  });
});

describe('striking a match', () => {
  it('spends one wherever the player is, and never the box', async () => {
    const { signedIn } = standing();
    const anna = await signedIn(ANNA);
    assert.equal(await anna.ask(strike), 'no-match');
    await anna.stand(DEEP);
    await anna.ask(take);
    await anna.stand(LOT);
    assert.equal(await anna.ask(strike), null);
    assert.deepEqual(anna.carries(), { matchbox: 1 });
    assert.equal(await anna.ask(strike), 'no-match');
  });
});

describe('setting a mannequin alight', () => {
  it('takes a burning match, the fine and a mannequin, and hands it to the beings', async () => {
    const { signedIn, clock, ignited } = standing();
    const { room, at, beat } = await mannequinOn(20);
    clock.now = at;
    const [anna, boris] = [await signedIn(ANNA), await signedIn(BORIS)];
    assert.equal(await anna.ask(light), 'too-far');
    await anna.stand(room);
    await boris.stand(room);
    assert.equal(await anna.ask({ ...light, room: '20/4/3' }), 'nothing-there');
    await anna.ask(take);
    assert.equal(await anna.ask(light), 'no-match');
    await anna.ask(strike);
    // The match burns in one player's hand.
    assert.equal(await boris.ask(light), 'no-match');
    assert.equal(await anna.ask(light), null);
    assert.equal(anna.balance(), 100 - matchPriceOf(20) - fineOf(20));
    const [lit] = ignited;
    assert.ok(lit !== undefined);
    assert.equal(lit.by, ANNA);
    assert.equal(lit.beat, beat);
    assert.equal(await anna.ask(light), 'nothing-there');
    assert.equal(ignited.length, 1);
  });

  it('takes a fine for each of two lit by one match, and none it cannot have', async () => {
    const { signedIn, being, ignited } = standing();
    const { room, beat } = await mannequinOn(20);
    const stands = (): void => {
      being(({ settle }) => {
        settle(room, beat);
      });
    };
    stands();
    const anna = await signedIn(ANNA);
    await anna.stand(room);
    await anna.ask(take);
    await anna.ask(strike);
    assert.equal(await anna.ask(light), null);
    stands();
    assert.equal(await anna.ask(light), null);
    stands();
    const left = anna.balance();
    assert.ok(left !== undefined && left < fineOf(20));
    assert.equal(await anna.ask(light), 'short');
    assert.equal(anna.balance(), left);
    assert.equal(ignited.length, 2);
  });

  it('is too late once the match has burnt out', async () => {
    const { signedIn, being, clock } = standing();
    const { room, beat } = await mannequinOn(20);
    being(({ settle }) => {
      settle(room, beat);
    });
    const anna = await signedIn(ANNA);
    await anna.stand(room);
    await anna.ask(take);
    await anna.ask(strike);
    // Five seconds of grace for the wire, and a millisecond over them.
    clock.now += (MATCH_BURNS_FOR + 5) * 1000 + 1;
    assert.equal(await anna.ask(light), 'no-match');
    clock.now -= 1;
    assert.equal(await anna.ask(light), null);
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
});

describe('the world', () => {
  it('gives cubles for the asking on a preview alone', async () => {
    const { signedIn } = standing({ isLive: true });
    const anna = await signedIn(ANNA);
    assert.equal(await anna.ask(free(5)), 'not-here');
    assert.equal(anna.balance(), 100);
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
