import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOBODYS_ID, TAX_WAITS } from '@/cube/shared/backend-protocol';

import { paidBy, TAX, waited } from './arriving.test-kit';
import { ANNA, BORIS, HERE, hungIn, ONE } from './drawings.test-kit';
import { awoken, notify, pushed, wokenOf } from './waking.test-kit';
import { DEEP, standing, within } from './world.test-kit';

const visit = { do: 'visit', creature: 'one' } as const;
const woke = { do: 'woke', creature: 'one' } as const;

describe('a creature that came alive out of a player’s drawing', () => {
  it('is told of to that player alone, until they know', async () => {
    const { world, anna } = await awoken();
    const boris = await world.signedIn(BORIS);
    assert.deepEqual(wokenOf(anna), ['one']);
    assert.deepEqual(wokenOf(boris), []);
    const other = await world.signedIn(ANNA);
    assert.equal(await anna.ask(woke), null);
    assert.deepEqual(wokenOf(other), []);
    world.restart();
    assert.deepEqual(wokenOf(await world.signedIn(ANNA)), []);
  });

  it('is told of to nobody where the drawing is nobody’s', () => {
    const world = standing();
    world.made.creatures = [ONE];
    world.restart();
    assert.equal(hungIn(world).length, 1);
    assert.deepEqual(world.kept('woken'), []);
  });

  it('is news again once it has been gone from the code', async () => {
    const { world, anna, creature } = await awoken();
    await anna.ask(woke);
    world.made.creatures = [];
    world.restart();
    assert.deepEqual(wokenOf(await world.signedIn(ANNA)), []);
    world.made.creatures = [creature];
    world.restart();
    assert.deepEqual(wokenOf(await world.signedIn(ANNA)), ['one']);
    world.made.creatures = [];
    world.restart();
    assert.deepEqual(world.kept('woken'), []);
  });

  it('is not told of while its drawing is hidden', async () => {
    const { world, anna } = await awoken();
    const seq = hungIn(world)[0]?.seq ?? -1;
    assert.equal(world.tend({ room: HERE, seq, fate: 'hidden' }), null);
    assert.deepEqual(wokenOf(await world.signedIn(ANNA)), []);
    assert.equal(await anna.ask(visit), 'gone');
  });

  it('is no news to whoever’s name is taken off it, nor to whoever signs it next', async () => {
    const { world, anna, creature } = await awoken();
    const signs = (by: string) =>
      world.tend({ room: HERE, seq: hungIn(world)[0]?.seq ?? -1, by });
    assert.equal(signs(NOBODYS_ID), null);
    assert.deepEqual(wokenOf(anna), []);
    assert.equal(await anna.ask(visit), 'gone');
    assert.deepEqual(world.kept('woken'), []);
    // Under another name it comes alive again, as nobody's still.
    world.made.creatures = [{ ...creature, name: 'other' }];
    world.restart();
    assert.deepEqual(world.kept('woken'), []);
    assert.equal(signs(BORIS), null);
    assert.deepEqual(wokenOf(await world.signedIn(BORIS)), []);
  });

  it('leaves nothing of a player who deletes their data', async () => {
    const { world } = await pushed();
    world.forget(ANNA);
    assert.deepEqual(world.kept('woken'), []);
    assert.deepEqual(world.kept('notified'), []);
  });
});

describe('visiting a creature', () => {
  it('has its player stand before the drawing for nothing, with a way back', async () => {
    const { world, anna } = await awoken();
    const had = anna.balance();
    assert.equal(await anna.ask(visit), null);
    assert.partialDeepStrictEqual(anna.news('answer').at(-1), {
      creature: 'one',
      room: HERE,
    });
    assert.deepEqual(wokenOf(anna), []);
    assert.deepEqual(anna.news('owed').at(-1)?.owed, {
      on: 'teleportation',
      price: TAX,
      waitsMs: 1000 * TAX_WAITS,
      back: within(DEEP),
      isWaived: true,
    });
    waited(world);
    assert.deepEqual(paidBy(anna), []);
    assert.equal(anna.balance(), had);
  });

  it('is done once', async () => {
    const { anna } = await awoken();
    await anna.ask(visit);
    await anna.ask({ do: 'back' });
    assert.equal(await anna.ask(visit), 'gone');
    assert.deepEqual(anna.news('owed').at(-1)?.owed, null);
  });

  it('is for nobody but its player, and neither is saying they know of it', async () => {
    const { world, anna } = await awoken();
    const boris = await world.signedIn(BORIS);
    await boris.stand(DEEP);
    assert.equal(await boris.ask(visit), 'gone');
    assert.equal(await boris.ask({ do: 'visit' }), 'gone');
    assert.deepEqual(boris.news('owed'), []);
    assert.equal(await boris.ask(woke), null);
    assert.equal(world.kept('woken').length, 1);
    assert.equal(await anna.ask(visit), null);
  });

  it('leads nowhere with no creature named before any push is sent', async () => {
    const { anna } = await awoken();
    await anna.ask(notify('hers'));
    assert.equal(await anna.ask({ do: 'visit' }), 'gone');
  });
});
