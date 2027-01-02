import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PIN_LICENCE } from '@/cube/shared/backend-protocol';
import { priceOf, restroomsFrom, roomKey } from '@/cube/entities/world';

import { rolled } from '@/cube-backend/features/orders';

import {
  ANNA,
  awaitNext,
  BORIS,
  DOT,
  DRAWING,
  HERE,
  holder,
  hungIn,
  littered,
  ONE,
  pin,
  pinned,
  restroom,
} from './drawings.test-kit';
import { DEEP } from './world.test-kit';

const PAID = priceOf('drawing', restroom.n);

/** What another world has in the same restroom. */
const brought = {
  by: ANNA,
  at: 5000,
  licence: PIN_LICENCE,
  strokes: DRAWING,
} as const;
const BRING = { room: HERE, brought };

describe('tending a drawing', () => {
  it('hides it, tells every open page, and takes that back', async () => {
    const { world, hung, asItIs } = await pinned();
    const boris = await world.signedIn(BORIS);
    assert.equal(world.tend({ ...asItIs(), fate: 'hidden' }), null);
    assert.equal(hung().fate, 'hidden');
    assert.partialDeepStrictEqual(boris.news('entries').at(-1)?.entries, [
      { about: 'drawing', room: HERE, fate: 'hidden' },
    ]);
    assert.equal(world.tend({ ...asItIs(), fate: null }), null);
    assert.equal(hung().fate, undefined);
  });

  it('hides it from everybody, its restroom still taken and its cubles still held', async () => {
    const { world, anna, hung, asItIs } = await pinned();
    const left = anna.balance();
    assert.equal(world.tend({ ...asItIs(), fate: 'hidden' }), null);
    assert.equal(world.drawnIn(HERE), null);
    assert.equal(hung().reserved, PAID);
    assert.equal(anna.balance(), left);
    const next = await awaitNext(world);
    const boris = await holder(world, BORIS);
    const second = { ...pin, sheet: next, strokes: DOT };
    assert.equal(await boris.ask(second), 'hung');
    assert.equal(world.tend({ ...asItIs(), fate: null }), null);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.equal(hung().reserved, PAID);
    assert.equal(anna.balance(), left);
  });

  it('shows other strokes in place of the player’s, and gives theirs back', async () => {
    const { world, hung, asItIs } = await pinned();
    assert.equal(world.tend({ ...asItIs(), strokes: DOT }), null);
    assert.deepEqual(world.drawnIn(HERE), DOT);
    // All at one moment, yet a page has to hear each time that they changed.
    const { redrawn = 0, receipt } = hung();
    assert.ok(redrawn > receipt.at);
    assert.ok(!JSON.stringify(world.entries()).includes('points'));
    world.restart();
    assert.deepEqual(world.drawnIn(HERE), DOT);
    assert.equal(world.tend({ ...asItIs(), strokes: null }), null);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.ok((hung().redrawn ?? 0) > redrawn);
  });

  it('does it once: said again, it changes nothing, then or once taken back', async () => {
    const { world, hung, asItIs } = await pinned();
    const hide = { ...asItIs(), fate: 'hidden' } as const;
    assert.equal(world.tend(hide), null);
    const once = hung();
    assert.equal(world.tend(hide), 'changed');
    assert.deepEqual(hung(), once);
    assert.equal(world.tend({ ...asItIs(), fate: null }), null);
    assert.equal(world.tend(hide), 'changed');
    assert.equal(hung().fate, undefined);
  });

  it('touches no drawing but the one it names', async () => {
    const { world, hung, asItIs } = await pinned();
    const hide = { ...asItIs(), fate: 'hidden' } as const;
    assert.equal(world.tend({ ...hide, room: roomKey(DEEP) }), 'changed');
    world.forget(ANNA);
    assert.equal(world.tend(hide), 'changed');
    const next = await awaitNext(world);
    const boris = await holder(world, BORIS);
    await boris.ask({ ...pin, sheet: next, strokes: DOT });
    assert.equal(world.tend(hide), 'changed');
    assert.equal(hung().fate, undefined);
    assert.deepEqual(world.drawnIn(HERE), DOT);
  });

  it('leaves nothing of either drawing behind whoever deletes their data', async () => {
    const { world, asItIs } = await pinned();
    assert.equal(world.tend({ ...asItIs(), strokes: DOT }), null);
    world.forget(ANNA);
    assert.equal(world.drawnIn(HERE), null);
    assert.deepEqual(world.kept('drawn'), []);
  });
});

describe('bringing a drawing from another world', () => {
  it('hangs it as its player’s, for nothing, and tells every open page', async () => {
    const world = littered();
    const boris = await world.signedIn(BORIS);
    assert.equal(world.tend(BRING), null);
    const { by, at, licence } = brought;
    const entry = {
      about: 'drawing',
      room: HERE,
      receipt: { by, paid: 0, at },
      reserved: 0,
      licence,
    };
    assert.partialDeepStrictEqual(hungIn(world), [entry]);
    assert.partialDeepStrictEqual(boris.news('entries').at(-1)?.entries, [
      entry,
    ]);
    world.restart();
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
  });

  it('hangs it once, and in no room but a restroom with nothing in it', async () => {
    const world = littered();
    assert.equal(world.tend({ ...BRING, room: roomKey(DEEP) }), 'no-restroom');
    assert.equal(world.tend(BRING), null);
    assert.equal(world.tend(BRING), 'taken');
    const [, next] = restroomsFrom(rolled, DEEP, 2);
    assert.ok(next);
    const elsewhere = { ...BRING, room: roomKey(next.room) };
    assert.equal(world.tend(elsewhere), 'twice');
    assert.equal(hungIn(world).length, 1);
    const { world: other, hung } = await pinned();
    const before = hung();
    assert.equal(other.tend(BRING), 'taken');
    assert.deepEqual(hung(), before);
  });

  it('has the creature made of it take it for its own', () => {
    const world = littered();
    assert.equal(world.tend(BRING), null);
    world.made.creatures = [{ ...ONE, pinnedAt: brought.at }];
    world.restart();
    assert.partialDeepStrictEqual(hungIn(world), [
      { room: HERE, receipt: { by: ANNA }, creature: ONE.name },
    ]);
    world.made.creatures = [];
    world.restart();
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
  });

  it('takes it down with the data of whoever it is by', async () => {
    const world = littered();
    await world.signedIn(ANNA);
    assert.equal(world.tend(BRING), null);
    world.forget(ANNA);
    assert.deepEqual(hungIn(world), []);
    assert.deepEqual(world.kept('drawn'), []);
  });
});
