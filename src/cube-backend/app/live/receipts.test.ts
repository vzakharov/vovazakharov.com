import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  fineOf,
  matchboxPriceOf,
  priceOf,
  roomKey,
} from '@/cube/entities/world';

import {
  BOX,
  BOX_OF_TWO,
<<<<<<< HEAD
=======
  burning,
>>>>>>> origin/claude/cube-player-traces-8EhGS
  burns,
  deathIn,
  DEEP,
  idOf,
  LOT,
  mannequinOn,
  ownerOf,
  standing,
} from './world.test-kit';

const ANNA = idOf(1);

/** The last entry `world` has of each kind, players' aside. */
const lastingOf = ({ entries }: ReturnType<typeof standing>) =>
  entries().filter(({ about }) => about !== 'player');

describe('the ledger', () => {
  it('says of each change of the world who paid for it, how much and when', async () => {
    const world = standing();
    const { clock } = world;
    const anna = await ownerOf(world, ANNA, 1000);
    const bought = clock.now;
    const { room, at } = await mannequinOn(DEEP.n);
    assert.equal(roomKey(room), BOX);
    clock.now = at;
    await anna.stand(DEEP);
    await burns(anna);
    const receipts = lastingOf(world).map((entry) => [
      entry.about,
      'receipt' in entry ? entry.receipt : null,
    ]);
    const box = matchboxPriceOf(DEEP.n, BOX_OF_TWO.matches);
    assert.deepEqual(receipts, [
      ['room', { by: ANNA, paid: priceOf(LOT.n), at: bought }],
      ['find', { by: ANNA, paid: box, at }],
      ['mannequin', { by: ANNA, paid: fineOf(DEEP.n), at }],
    ]);
  });

  it('keeps the receipt of a mannequin that has come back', async () => {
<<<<<<< HEAD
    const world = standing();
    const { room, at, beat } = await mannequinOn(DEEP.n);
    world.clock.now = at;
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    await burns(anna);
=======
    const { world, room, beat } = await burning(ANNA);
>>>>>>> origin/claude/cube-player-traces-8EhGS
    const burnt = lastingOf(world).at(-1);
    assert.partialDeepStrictEqual(burnt, { about: 'mannequin', beat: null });
    world.being(({ settle }) => {
      settle(room, beat);
    });
    const back = lastingOf(world).at(-1);
    assert.partialDeepStrictEqual(back, { about: 'mannequin', beat });
    assert.ok(back?.about === 'mannequin' && burnt?.about === 'mannequin');
    assert.deepEqual(back.receipt, burnt.receipt);
  });

  it('says nothing of what leaves the world as it was: going home, rising, a gift', async () => {
    const world = standing();
    const anna = await ownerOf(world, ANNA, 1000);
    const before = lastingOf(world);
    await anna.stand(DEEP);
    assert.equal(await anna.ask({ do: 'go', room: roomKey(LOT) }), null);
    world.being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    assert.equal(await anna.ask({ do: 'risen' }), null);
    world.clock.now += 24 * 60 * 60 * 1000;
    await world.signedIn(ANNA);
    assert.ok((anna.balance() ?? 0) < 1000);
    assert.deepEqual(lastingOf(world), before);
  });
});
