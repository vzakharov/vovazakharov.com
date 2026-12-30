import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { restroomsFrom, roomKey } from '@/cube/entities/world';

import {
  ANNA,
  BORIS,
  granted,
  ID,
  pinIn,
  shared,
  THERE,
  THERE_KEY,
  VERA,
} from './cubons.test-kit';
import { rolled } from './floor';
import { DEEP, type Page } from './world.test-kit';

/** What the world says of where the cubon of `claim` is, asked by `page`: its room, or why not. */
async function followed(page: Page, claim: string) {
  const denied = await page.ask({ do: 'follow', claim });
  return denied ?? page.news('answer').at(-1)?.room;
}

/** The world where Boris, who stands in the restroom of Anna's cubon, has taken it by `claim`. */
async function taken() {
  const { world, anna } = await granted();
  const claim = await shared(anna);
  const boris = await world.signedIn(BORIS);
  await boris.stand(THERE);
  assert.equal(await boris.ask({ do: 'claim', claim }), null);
  return { world, anna, boris, claim };
}

describe('following a cubon', () => {
  it('leads its giver to whoever has it, wherever they are by then, gone home or not', async () => {
    const { anna, boris, claim } = await taken();
    assert.equal(await followed(anna, claim), THERE_KEY);
    await boris.stand(DEEP);
    assert.equal(await followed(anna, claim), roomKey(DEEP));
    boris.close();
    assert.equal(await followed(anna, claim), roomKey(DEEP));
  });

  it('leads to whoever has its sheet, and then to its drawing', async () => {
    const { anna, boris, claim } = await taken();
    assert.equal(await boris.ask({ do: 'redeem', cubon: ID }), null);
    const [, near] = restroomsFrom(rolled, THERE, 2);
    assert.ok(near !== undefined);
    await boris.stand(near.room);
    assert.equal(await followed(anna, claim), roomKey(near.room));
    assert.equal(await boris.ask(pinIn(near.room)), null);
    await boris.stand(DEEP);
    assert.equal(await followed(anna, claim), roomKey(near.room));
  });

  it('is for its giver alone, by the claim they made', async () => {
    const { world, boris, claim } = await taken();
    assert.equal(await followed(boris, claim), 'gone');
    const vera = await world.signedIn(VERA);
    await vera.stand(DEEP);
    assert.equal(await followed(vera, claim), 'gone');
    const forged = claim.replace(ANNA, VERA);
    assert.equal(await followed(vera, forged), 'gone');
  });

  it('leads nowhere once whoever took it has deleted their data', async () => {
    const { world, anna, claim } = await taken();
    world.forget(BORIS);
    assert.equal(await followed(anna, claim), 'gone');
  });

  it('leads nowhere while whoever took it is on the island', async () => {
    const { world, anna } = await granted();
    const claim = await shared(anna);
    const boris = await world.signedIn(BORIS);
    assert.equal(await boris.ask({ do: 'claim', claim }), null);
    assert.equal(await followed(anna, claim), 'gone');
  });
});
