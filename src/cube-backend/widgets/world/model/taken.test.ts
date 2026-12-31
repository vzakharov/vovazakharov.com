import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { restroomsFrom, roomKey } from '@/cube/entities/world';

import { rolled } from '@/cube-backend/features/orders';

import {
  ANNA,
  BORIS,
  CUBON,
  granted,
  ID,
  OTHER_ID,
  pinIn,
  shared,
  THERE,
  THERE_KEY,
  VERA,
} from './cubons.test-kit';
import { DEEP, type Page, within } from './world.test-kit';

const TAKEN = { cubon: ID, isRedeemed: false };
const OTHER_TAKEN = { cubon: OTHER_ID, isRedeemed: false };
const REDEEMED = { cubon: ID, isRedeemed: true };

const heard = { do: 'heard', ...TAKEN } as const;
const heardRedeemed = { do: 'heard', ...REDEEMED } as const;

/** What the world says of where the cubon taken from `page`'s player is: its room, or why not. */
async function followed(page: Page) {
  const denied = await page.ask({ do: 'follow', cubon: ID });
  return denied ?? page.news('answer').at(-1)?.room;
}

/** What `page` was last told of the cubons taken from its player, by news of its own or on being welcomed. */
const takenOn = (page: Page) =>
  page.news('taken').at(-1)?.taken ?? page.news('welcome').at(-1)?.taken;

/** Has `taker`'s player take `cubon` by a link that `giver`'s makes. */
async function handed(giver: Page, taker: Page, cubon = CUBON): Promise<void> {
  const claim = await shared(giver, cubon);
  assert.equal(await taker.ask({ do: 'claim', claim }), null);
}

/** The world where Boris, who stands in the restroom of Anna's cubon, has taken it from her. */
async function taken(...cubons: string[]) {
  const { world, anna } = await granted(...cubons);
  const boris = await world.signedIn(BORIS);
  await boris.stand(THERE);
  await handed(anna, boris);
  return { world, anna, boris };
}

/** That world once Boris has redeemed it. */
async function redeemed() {
  const at = await taken();
  assert.equal(await at.boris.ask({ do: 'redeem', cubon: ID }), null);
  return at;
}

describe('hearing that a cubon is taken', () => {
  it('is for its giver, on every page they have and any they open later', async () => {
    const { world, anna } = await granted();
    const phone = await world.signedIn(ANNA);
    assert.deepEqual(takenOn(anna), []);
    const boris = await world.signedIn(BORIS);
    await handed(anna, boris);
    for (const page of [anna, phone]) assert.deepEqual(takenOn(page), [TAKEN]);
    assert.deepEqual(takenOn(boris), []);
    world.restart();
    assert.deepEqual(takenOn(await world.signedIn(ANNA)), [TAKEN]);
    assert.deepEqual(takenOn(await world.signedIn(BORIS)), []);
  });

  it('is over on all of them once one has said so', async () => {
    const { world, anna } = await taken();
    const phone = await world.signedIn(ANNA);
    assert.equal(await phone.ask(heard), null);
    for (const page of [anna, phone, await world.signedIn(ANNA)])
      assert.deepEqual(takenOn(page), []);
    const count = anna.news('taken').length;
    assert.equal(await anna.ask(heard), null);
    assert.equal(anna.news('taken').length, count);
  });

  it('is of each one taken', async () => {
    const { world, anna } = await taken(ID, OTHER_ID);
    const vera = await world.signedIn(VERA);
    await handed(anna, vera, { id: OTHER_ID, passed: 0 });
    assert.deepEqual(takenOn(anna), [TAKEN, OTHER_TAKEN]);
    assert.equal(await anna.ask(heard), null);
    assert.deepEqual(takenOn(anna), [OTHER_TAKEN]);
  });

  it('is of none they redeemed themselves', async () => {
    const { anna } = await taken(ID, OTHER_ID);
    assert.equal(await anna.ask({ do: 'redeem', cubon: OTHER_ID }), null);
    assert.deepEqual(takenOn(anna), [TAKEN]);
  });

  it('is of none they have back', async () => {
    const { anna, boris } = await taken();
    await handed(boris, anna, { id: ID, passed: 1 });
    assert.deepEqual(takenOn(anna), []);
    assert.deepEqual(takenOn(boris), [TAKEN]);
  });

  it('is for whoever passed it on last, and over for whoever did before', async () => {
    const { world, anna, boris } = await taken(ID, OTHER_ID);
    const phone = await world.signedIn(ANNA);
    const vera = await world.signedIn(VERA);
    await handed(boris, vera, { id: ID, passed: 1 });
    for (const page of [anna, phone, await world.signedIn(ANNA)])
      assert.deepEqual(takenOn(page), []);
    assert.deepEqual(takenOn(boris), [TAKEN]);
    assert.equal(await vera.ask({ do: 'redeem', cubon: ID }), null);
    for (const page of [anna, phone]) assert.deepEqual(takenOn(page), []);
    assert.deepEqual(takenOn(boris), [REDEEMED]);
    assert.equal(await followed(anna), 'gone');
    await vera.stand(DEEP);
    assert.equal(await followed(boris), roomKey(DEEP));
  });

  it('comes to whoever passes it on after one who has heard', async () => {
    const { world, anna, boris } = await taken();
    assert.equal(await anna.ask(heard), null);
    const count = anna.news('taken').length;
    await handed(boris, await world.signedIn(VERA), { id: ID, passed: 1 });
    assert.deepEqual(takenOn(boris), [TAKEN]);
    assert.equal(anna.news('taken').length, count);
  });

  it('is not kept of whoever has deleted their data', async () => {
    const { world } = await taken();
    assert.equal(world.kept('taken').length, 1);
    world.forget(ANNA);
    assert.deepEqual(world.kept('taken'), []);
  });
});

describe('hearing that a taken cubon is redeemed', () => {
  it('comes after hearing that it is taken, on every page and any opened later', async () => {
    const { world, anna, boris } = await taken();
    const phone = await world.signedIn(ANNA);
    assert.equal(await anna.ask(heard), null);
    assert.equal(await boris.ask({ do: 'redeem', cubon: ID }), null);
    world.restart();
    for (const page of [anna, phone, await world.signedIn(ANNA)])
      assert.deepEqual(takenOn(page), [REDEEMED]);
    assert.deepEqual(takenOn(boris), []);
  });

  it('is all there is to hear, where they have yet to hear that it is taken', async () => {
    const { anna } = await redeemed();
    assert.deepEqual(takenOn(anna), [REDEEMED]);
  });

  it('is not over by a word that it is taken, said too late', async () => {
    const { world, anna } = await redeemed();
    assert.equal(await anna.ask(heard), null);
    assert.deepEqual(takenOn(await world.signedIn(ANNA)), [REDEEMED]);
  });

  it('is over once they have said so, with nothing kept of it', async () => {
    const { world, anna } = await redeemed();
    const phone = await world.signedIn(ANNA);
    assert.equal(await phone.ask(heardRedeemed), null);
    for (const page of [anna, phone]) assert.deepEqual(takenOn(page), []);
    assert.deepEqual(world.kept('taken'), []);
  });

  it('is not to be said before it is', async () => {
    const { world, anna } = await taken();
    assert.equal(await anna.ask(heardRedeemed), null);
    assert.deepEqual(takenOn(await world.signedIn(ANNA)), [TAKEN]);
  });
});

describe('following a cubon', () => {
  it('leads its giver to whoever redeemed it, once', async () => {
    const { anna } = await redeemed();
    assert.equal(await followed(anna), THERE_KEY);
    assert.deepEqual(takenOn(anna), []);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads nowhere before it is redeemed, and is still to be done after', async () => {
    const { anna, boris } = await taken();
    assert.equal(await followed(anna), 'gone');
    assert.deepEqual(takenOn(anna), [TAKEN]);
    assert.equal(await boris.ask({ do: 'redeem', cubon: ID }), null);
    assert.equal(await followed(anna), THERE_KEY);
  });

  it('leads wherever they are by then, gone home or not', async () => {
    const { anna, boris } = await redeemed();
    await boris.stand(DEEP);
    boris.close();
    assert.equal(await followed(anna), roomKey(DEEP));
  });

  it('leads to its drawing once that hangs', async () => {
    const { anna, boris } = await redeemed();
    const [, near] = restroomsFrom(rolled, THERE, 2);
    assert.ok(near !== undefined);
    await boris.stand(near.room);
    assert.equal(await boris.ask(pinIn(near.room)), null);
    await boris.stand(DEEP);
    assert.equal(await followed(anna), roomKey(near.room));
  });

  it('is for its giver alone, until they have heard', async () => {
    const { world, anna, boris } = await redeemed();
    const vera = await world.signedIn(VERA);
    await vera.stand(DEEP);
    assert.equal(await followed(boris), 'gone');
    assert.equal(await followed(vera), 'gone');
    assert.equal(await anna.ask(heardRedeemed), null);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads nowhere once whoever redeemed it has deleted their data', async () => {
    const { world, anna } = await redeemed();
    world.forget(BORIS);
    assert.equal(await followed(anna), 'gone');
  });

  it('leads nowhere while whoever redeemed it is on the island', async () => {
    const { anna, boris } = await redeemed();
    await boris.hear(JSON.stringify({ pose: within(THERE), ashore: true }));
    assert.equal(await followed(anna), 'gone');
  });
});
