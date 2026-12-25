import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pocketOwnerOf } from '@/cube/shared/backend-protocol';
import { roomKey } from '@/cube/entities/world';

import {
  BOX,
  burns,
  deathIn,
  DEEP,
  FIRST_GIFT,
  idOf,
  living,
  LOT,
  mannequinOn,
  ownerOf,
  standing,
  strike,
  take,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** What the public ledger of `world` says each thing is. */
const saidOf = ({ entries }: ReturnType<typeof standing>) =>
  Object.fromEntries(
    entries().map((entry) => [
      entry.about === 'undone' ? entry.thing : `${entry.about}, as changed`,
      entry.about,
    ]),
  );

describe('a player who deletes their data', () => {
  it('leaves their room for sale and what they took where it lay', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, FIRST_GIFT);
    await anna.stand(DEEP);
    assert.equal(await anna.ask(take), null);
    const boris = await world.signedIn(BORIS);
    await boris.stand(DEEP);
    assert.equal(await boris.ask(take), 'nothing-there');
    world.forget(ANNA);
    assert.equal(anna.isOpen(), false);
    assert.equal(await boris.ask(take), null);
    assert.deepEqual(boris.matchboxes(), [{ room: BOX, matches: 2 }]);
    // `ownerOf` buys the very room again.
    const next = await ownerOf(world, idOf(3), 5);
    assert.equal(next.balance(), 5);
  });

  it('is told of to everybody as things undone, their pocket to nobody', async () => {
    const world = standing();
    const boris = await world.signedIn(BORIS);
    const anna = await ownerOf(world, ANNA, FIRST_GIFT);
    await anna.stand(DEEP);
    await anna.ask(take);
    const before = boris.news('entries').length;
    world.forget(ANNA);
    const heard = boris
      .news('entries')
      .slice(before)
      .flatMap(({ entries }) => entries);
    assert.deepEqual(
      heard.map((entry) => entry.about === 'undone' && entry.thing),
      [`room/${roomKey(LOT)}`, `find/${BOX}`],
    );
    const late = await world.signedIn(idOf(3));
    const told = late.news('entries').flatMap(({ entries }) => entries);
    assert.ok(told.every((entry) => pocketOwnerOf(entry) !== ANNA));
  });

  it('is in the public ledger by ID alone, and nobody is named as a taker', async () => {
    const world = standing();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(take);
    const taken = world.entries().find(({ about }) => about === 'find');
    assert.deepEqual(Object.keys(taken ?? {}).toSorted(), [
      'about',
      'room',
      'seq',
    ]);
    world.forget(ANNA);
    assert.deepEqual(saidOf(world), {
      [`find/${BOX}`]: 'undone',
      [`player/${ANNA}`]: 'undone',
    });
  });

  it('takes nothing of anybody else’s along', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, FIRST_GIFT);
    const boris = await world.signedIn(BORIS);
    await boris.stand(DEEP);
    await boris.ask(take);
    const kept = world.entries().filter(({ about }) => about !== 'find');
    world.forget(BORIS);
    assert.equal(anna.isOpen(), true);
    assert.equal(anna.balance(), FIRST_GIFT);
    assert.equal(await anna.ask({ do: 'free', count: 1 }), null);
    assert.equal(kept.filter(({ about }) => about === 'room').length, 1);
    assert.equal(
      world.entries().filter(({ about }) => about === 'room').length,
      1,
    );
  });

  it('has an order under way change nothing', async () => {
    const world = standing();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    const order = anna.hear(JSON.stringify({ ...take, ask: 99 }));
    world.forget(ANNA);
    await order;
    assert.deepEqual(saidOf(world), { [`player/${ANNA}`]: 'undone' });
  });

  it('is one the world never heard of, over a restart as well', async () => {
    const world = standing();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(take);
    await anna.ask(strike);
    world.being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    world.forget(ANNA);
    world.restart();
    // The same ID, which no key makes again, stands for one with nothing.
    const page = world.page();
    world.clock.now += 1;
    const session = await world.sessionOf(ANNA);
    assert.equal(
      await page.ask({ do: 'hello', since: 0, session }),
      'signed-out',
    );
    assert.deepEqual(saidOf(world), {
      [`find/${BOX}`]: 'undone',
      [`player/${ANNA}`]: 'undone',
    });
  });

  it('has the mannequin they lit put itself out and go back to its stand', async () => {
    const world = standing({ inhabited: living });
    world.clock.now = (await mannequinOn(DEEP.n)).at;
    const anna = await world.signedIn(ANNA);
    await anna.ask({ do: 'free', count: 10_000 });
    await anna.stand(DEEP);
    await burns(anna);
    const beats = () =>
      world
        .entries()
        .flatMap((entry) => (entry.about === 'mannequin' ? [entry.beat] : []));
    assert.deepEqual(beats(), [null]);
    world.forget(ANNA);
    world.restart();
    world.elapse(48);
    assert.equal(beats().length, 1);
    assert.notEqual(beats()[0], null);
  });
});
