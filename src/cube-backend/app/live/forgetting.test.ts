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

type World = ReturnType<typeof standing>;

/** What the public ledger of `world` says each thing is. */
const saidOf = ({ entries }: World) =>
  Object.fromEntries(
    entries().map((entry) => [
      entry.about === 'undone' ? entry.thing : `${entry.about}, as changed`,
      entry.about,
    ]),
  );

/** The entries of the public ledger of `world` with `id` anywhere in them. */
const naming = ({ entries }: World, id: string) =>
  entries().filter((entry) => JSON.stringify(entry).includes(id));

/** What the public ledger of `world` says of the mannequins ever lit. */
const mannequinsOf = ({ entries }: World) =>
  entries().flatMap((entry) => (entry.about === 'mannequin' ? [entry] : []));

/** A world in which Anna has just set the mannequin of `DEEP` alight. */
async function burning(parts?: Parameters<typeof standing>[0]) {
  const world = standing(parts);
  const { room, beat, at } = await mannequinOn(DEEP.n);
  world.clock.now = at;
  const anna = await world.signedIn(ANNA);
  await anna.ask({ do: 'free', count: 10_000 });
  await anna.stand(DEEP);
  await burns(anna);
  return { world, room, beat };
}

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

  it('is named in the public ledger by nothing but the pocket that was theirs', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, FIRST_GIFT);
    await anna.stand(DEEP);
    await anna.ask(take);
    assert.equal(naming(world, ANNA).length, 3);
    world.forget(ANNA);
    assert.deepEqual(saidOf(world), {
      [`room/${roomKey(LOT)}`]: 'undone',
      [`find/${BOX}`]: 'undone',
      [`player/${ANNA}`]: 'undone',
    });
    assert.equal(naming(world, ANNA).length, 1);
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
    // Sealed anew, a session of their key still opens to nobody.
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

  it('has the mannequin they lit put itself out and go back to its stand, naming nobody', async () => {
    const { world } = await burning({ inhabited: living });
    assert.equal(naming(world, ANNA).length, 3);
    world.forget(ANNA);
    const [out] = mannequinsOf(world);
    assert.partialDeepStrictEqual(out, { room: BOX, beat: null });
    assert.equal(naming(world, ANNA).length, 1);
    world.restart();
    world.elapse(48);
    const [back, ...others] = mannequinsOf(world);
    assert.equal(others.length, 0);
    assert.notEqual(back?.beat, null);
    assert.equal(back?.receipt, undefined);
    assert.equal(naming(world, ANNA).length, 1);
  });

  it('has a mannequin that came back before then be as it was at first', async () => {
    const { world, room, beat } = await burning();
    world.being(({ settle }) => {
      settle(room, beat);
    });
    assert.equal(mannequinsOf(world)[0]?.receipt?.by, ANNA);
    world.forget(ANNA);
    assert.deepEqual(mannequinsOf(world), []);
    assert.equal(saidOf(world)[`mannequin/${BOX}`], 'undone');
    assert.equal(naming(world, ANNA).length, 1);
  });
});
