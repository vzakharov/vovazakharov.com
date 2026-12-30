import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { restroomsFrom, roomKey } from '@/cube/entities/world';

import {
  ANNA,
  BORIS,
  granted,
  ID,
  OTHER_ID,
  pinIn,
  shared,
  THERE,
  THERE_KEY,
  VERA,
} from './cubons.test-kit';
import { rolled } from './floor';
import { DEEP, type Page } from './world.test-kit';

/** What the world says of where the cubon taken from `page`'s player is: its room, or why not. */
async function followed(page: Page) {
  const denied = await page.ask({ do: 'follow', cubon: ID });
  return denied ?? page.news('answer').at(-1)?.room;
}

/** Which cubons `page` was last told are taken, by news of its own or on being welcomed. */
const takenOn = (page: Page) =>
  page.news('taken').at(-1)?.taken ?? page.news('welcome').at(-1)?.taken;

/** The world where Boris, who stands in the restroom of Anna's cubon, has taken it by her claim. */
async function taken(...cubons: string[]) {
  const { world, anna } = await granted(...cubons);
  const claim = await shared(anna);
  const boris = await world.signedIn(BORIS);
  await boris.stand(THERE);
  assert.equal(await boris.ask({ do: 'claim', claim }), null);
  return { world, anna, boris, claim };
}

describe('hearing that a cubon is taken', () => {
  it('is for its giver, on every page they have and any they open later', async () => {
    const { world, anna } = await granted();
    const phone = await world.signedIn(ANNA);
    assert.deepEqual(takenOn(anna), []);
    const claim = await shared(anna);
    const boris = await world.signedIn(BORIS);
    assert.equal(await boris.ask({ do: 'claim', claim }), null);
    for (const page of [anna, phone]) assert.deepEqual(takenOn(page), [ID]);
    assert.deepEqual(takenOn(boris), []);
    world.restart();
    assert.deepEqual(takenOn(await world.signedIn(ANNA)), [ID]);
    assert.deepEqual(takenOn(await world.signedIn(BORIS)), []);
  });

  it('is over on all of them once one has said so', async () => {
    const { world, anna } = await taken();
    const phone = await world.signedIn(ANNA);
    assert.equal(await phone.ask({ do: 'heard', cubon: ID }), null);
    for (const page of [anna, phone, await world.signedIn(ANNA)])
      assert.deepEqual(takenOn(page), []);
    const count = anna.news('taken').length;
    assert.equal(await anna.ask({ do: 'heard', cubon: ID }), null);
    assert.equal(anna.news('taken').length, count);
  });

  it('is of each one taken', async () => {
    const { world, anna } = await taken(ID, OTHER_ID);
    const vera = await world.signedIn(VERA);
    const claim = await shared(anna, { id: OTHER_ID, passed: 0 });
    assert.equal(await vera.ask({ do: 'claim', claim }), null);
    assert.deepEqual(takenOn(anna), [ID, OTHER_ID]);
    assert.equal(await anna.ask({ do: 'heard', cubon: ID }), null);
    assert.deepEqual(takenOn(anna), [OTHER_ID]);
  });

  it('is of none they redeemed themselves, or have back', async () => {
    const { world, anna, boris } = await taken(ID, OTHER_ID);
    assert.equal(await anna.ask({ do: 'redeem', cubon: OTHER_ID }), null);
    assert.deepEqual(takenOn(anna), [ID]);
    const vera = await world.signedIn(VERA);
    const back = await shared(boris, { id: ID, passed: 1 });
    assert.equal(await vera.ask({ do: 'claim', claim: back }), null);
    assert.deepEqual(takenOn(anna), [ID]);
    assert.deepEqual(takenOn(boris), [ID]);
    const again = await shared(vera, { id: ID, passed: 2 });
    assert.equal(await boris.ask({ do: 'claim', claim: again }), null);
    assert.deepEqual(takenOn(boris), []);
    assert.deepEqual(takenOn(vera), [ID]);
  });

  it('is not kept of whoever has deleted their data', async () => {
    const { world } = await taken();
    assert.equal(world.kept('taken').length, 1);
    world.forget(ANNA);
    assert.deepEqual(world.kept('taken'), []);
  });
});

describe('following a cubon', () => {
  it('leads its giver to whoever has it, once', async () => {
    const { anna } = await taken();
    assert.equal(await followed(anna), THERE_KEY);
    assert.deepEqual(takenOn(anna), []);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads wherever they are by then, gone home or not', async () => {
    const { anna, boris } = await taken();
    await boris.stand(DEEP);
    boris.close();
    assert.equal(await followed(anna), roomKey(DEEP));
  });

  it('leads to whoever has its sheet', async () => {
    const { anna, boris } = await taken();
    assert.equal(await boris.ask({ do: 'redeem', cubon: ID }), null);
    await boris.stand(DEEP);
    assert.equal(await followed(anna), roomKey(DEEP));
  });

  it('leads to its drawing once that hangs', async () => {
    const { anna, boris } = await taken();
    assert.equal(await boris.ask({ do: 'redeem', cubon: ID }), null);
    const [, near] = restroomsFrom(rolled, THERE, 2);
    assert.ok(near !== undefined);
    await boris.stand(near.room);
    assert.equal(await boris.ask(pinIn(near.room)), null);
    await boris.stand(DEEP);
    assert.equal(await followed(anna), roomKey(near.room));
  });

  it('is for its giver alone, until they have heard', async () => {
    const { world, anna, boris } = await taken();
    const vera = await world.signedIn(VERA);
    await vera.stand(DEEP);
    assert.equal(await followed(boris), 'gone');
    assert.equal(await followed(vera), 'gone');
    assert.equal(await anna.ask({ do: 'heard', cubon: ID }), null);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads nowhere once whoever took it has deleted their data', async () => {
    const { world, anna } = await taken();
    world.forget(BORIS);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads nowhere while whoever took it is on the island', async () => {
    const { world, anna } = await granted();
    const claim = await shared(anna);
    const boris = await world.signedIn(BORIS);
    assert.equal(await boris.ask({ do: 'claim', claim }), null);
    assert.equal(await followed(anna), 'gone');
  });
});
