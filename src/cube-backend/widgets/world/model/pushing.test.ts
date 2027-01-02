import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { restroomsFrom, roomKey } from '@/cube/entities/world';

import { rolled } from '@/cube-backend/features/orders';

import {
  ANNA,
  awaitNext,
  BORIS,
  hungIn,
  ONE,
  pickUp,
  pin,
  pinned,
} from './drawings.test-kit';
import {
  awoken,
  browser,
  DAY_MS,
  firstOf,
  MINUTE_MS,
  notify,
  pushed,
  showingFrom,
  unnotify,
  until,
  wokenOf,
} from './waking.test-kit';
import { DEEP } from './world.test-kit';

/** A world where Anna's browser has just been sent the first push about her creature, and the showing it is for. */
async function sent() {
  const { bornAt, ...its } = await pushed();
  const first = firstOf(bornAt);
  await until(its.world, first.at + 1000);
  assert.equal(its.world.services.sent.length, 1);
  return { ...its, bornAt, first, next: showingFrom(first.endsAt + 1000) };
}

describe('a player’s browser', () => {
  it('is told in place of their page, and no more once they say so', async () => {
    const { anna } = await awoken();
    await anna.ask(notify('hers'));
    assert.deepEqual(wokenOf(anna), []);
    await anna.ask(unnotify('hers'));
    assert.deepEqual(wokenOf(anna), ['one']);
  });

  it('is one of a browser maker’s push service', async () => {
    const { world, anna } = await awoken();
    const endpoint = 'https://fcm.googleapis.com.evil.example/fcm/send/hers';
    const made = { do: 'notify', endpoint, isWanted: true } as const;
    assert.equal(await anna.ask(made), 'no-push-service');
    assert.deepEqual(world.kept('notified'), []);
  });

  it('is whoever’s signed in there last, and nobody else’s to turn off', async () => {
    const { world, anna } = await pushed();
    const boris = await world.signedIn(BORIS);
    await boris.ask(unnotify('hers'));
    assert.equal(world.kept('notified').length, 1);
    await boris.ask(notify('hers'));
    await anna.ask(unnotify('hers'));
    assert.partialDeepStrictEqual(world.kept('notified'), [{ account: BORIS }]);
  });

  it('is one of ten, the one seen longest ago making way', async () => {
    const { world, anna } = await pushed();
    world.clock.now += 1000;
    const others = Array.from({ length: 10 }, (_, nth) => `other-${nth}`);
    await Promise.all(others.map(async (other) => anna.ask(notify(other))));
    const kept = JSON.stringify(world.kept('notified'));
    assert.ok(!kept.includes(browser('hers')));
    assert.equal(world.kept('notified').length, 10);
  });
});

describe('a push about a creature', () => {
  it('goes out as it first stirs half an hour on, and is good until it is too late to come', async () => {
    const { world, first } = await sent();
    const [push] = world.services.sent;
    assert.equal(push?.endpoint, browser('hers'));
    assert.ok(Math.abs(push.seconds - (first.endsAt - first.at) / 1000) < 2);
  });

  it('goes out each time it stirs, until a browser has shown one', async () => {
    const { world, next } = await sent();
    const { services, shown } = world;
    await until(world, next.stirsAt - MINUTE_MS);
    assert.equal(services.sent.length, 1);
    await until(world, next.stirsAt + 1000);
    assert.equal(services.sent.length, 2);
    shown(browser('another'));
    await until(world, showingFrom(next.endsAt + 1000).stirsAt + 1000);
    assert.equal(services.sent.length, 3);
    shown(browser('hers'));
    await until(world, next.endsAt + DAY_MS);
    assert.equal(services.sent.length, 3);
    assert.deepEqual(wokenOf(await world.signedIn(ANNA)), []);
  });

  it('leads to the creature once followed, shown or not', async () => {
    const { world, anna } = await sent();
    world.shown(browser('hers'));
    assert.equal(await anna.ask({ do: 'visit' }), null);
    assert.equal(anna.news('answer').at(-1)?.creature, 'one');
    assert.equal(await anna.ask({ do: 'visit' }), 'gone');
  });

  it('goes out for two weeks at most, and then the page tells of it', async () => {
    const { world, bornAt } = await sent();
    const { services, signedIn } = world;
    await until(world, bornAt + 14 * DAY_MS - 1000);
    assert.deepEqual(wokenOf(await signedIn(ANNA)), []);
    await until(world, bornAt + 14 * DAY_MS + 1000);
    const sentThen = services.sent.length;
    await until(world, bornAt + 15 * DAY_MS);
    assert.equal(services.sent.length, sentThen);
    assert.deepEqual(wokenOf(await signedIn(ANNA)), ['one']);
  });

  it('has the page tell of it where no browser answers any more', async () => {
    const { world, anna, bornAt } = await pushed();
    world.services.gone.add(browser('hers'));
    await until(world, firstOf(bornAt).at + 1000);
    await until(world, bornAt + DAY_MS);
    assert.equal(world.services.sent.length, 1);
    assert.deepEqual(world.kept('notified'), []);
    assert.deepEqual(wokenOf(anna), ['one']);
  });

  it('is sent again the next time where its service failed, and the log names no browser', async () => {
    const { world, anna, bornAt } = await pushed();
    world.services.state.isDown = true;
    await until(world, bornAt + DAY_MS);
    assert.ok(world.services.sent.length > 1);
    assert.partialDeepStrictEqual(world.lines, [
      { event: 'push-failed', level: 'error' },
    ]);
    assert.ok(!JSON.stringify(world.lines).includes('hers'));
    assert.deepEqual(wokenOf(anna), []);
  });

  it('never goes out beside one about another creature of the same player’s', async () => {
    const { world, anna: page, hung } = await pinned();
    const sheet = await awaitNext(world);
    const [, second] = restroomsFrom(rolled, DEEP, 2);
    assert.ok(second !== undefined);
    await page.ask({ do: 'free', count: 1000 });
    await page.stand(DEEP);
    assert.equal(await page.ask(pickUp), null);
    await page.stand(second.room);
    const room = roomKey(second.room);
    assert.equal(await page.ask({ ...pin, sheet, room }), null);
    const other = hungIn(world).find((entry) => entry.room === room);
    assert.ok(other !== undefined);
    world.made.creatures = [
      { ...ONE, pinnedAt: hung().receipt.at },
      {
        ...ONE,
        name: 'two',
        restroom: room,
        pinnedAt: other.receipt.at,
      },
    ];
    world.restart();
    const anna = await world.signedIn(ANNA);
    assert.deepEqual(wokenOf(anna), ['one', 'two']);
    await anna.ask(notify('hers'));
    const { services, clock, kept } = world;
    const outs: Array<{ at: number; till: number }> = [];
    for (let n = 0; n < 24 * 60; n += 1) {
      const before = services.sent.length;
      world.elapse(1 / 60);
      const fresh = services.sent.slice(before);
      assert.ok(fresh.length <= 1);
      for (const { seconds } of fresh)
        outs.push({ at: clock.now, till: clock.now + 1000 * seconds });
    }
    assert.ok(outs.length > 4);
    for (const [nth, { at }] of outs.entries())
      assert.ok(nth === 0 || at >= (outs[nth - 1]?.till ?? 0) - 2 * MINUTE_MS);
    assert.equal(kept('woken').length, 2);
  });
});
