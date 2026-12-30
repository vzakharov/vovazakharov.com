import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { priceOf, roomKey } from '@/cube/entities/world';

import {
  ANNA,
  awaitNext,
  BORIS,
  DOT,
  DRAWING,
  HERE,
  holder,
  pin,
  pinned,
  restroom,
} from './drawings.test-kit';
import { DEEP } from './world.test-kit';

const PAID = priceOf('drawing', restroom.n);

describe('tending a drawing', () => {
  it('hides it, tells every open page, and takes that back', async () => {
    const { world, hung, asItIs } = await pinned();
    const boris = await world.signedIn(BORIS);
    assert.ok(world.tend({ ...asItIs(), fate: 'hidden' }));
    assert.equal(hung().fate, 'hidden');
    assert.partialDeepStrictEqual(boris.news('entries').at(-1)?.entries, [
      { about: 'drawing', room: HERE, fate: 'hidden' },
    ]);
    assert.ok(world.tend({ ...asItIs(), fate: null }));
    assert.equal(hung().fate, undefined);
  });

  it('hides it from everybody, its restroom still taken and its cubles still held', async () => {
    const { world, anna, hung, asItIs } = await pinned();
    const left = anna.balance();
    assert.ok(world.tend({ ...asItIs(), fate: 'hidden' }));
    assert.equal(world.drawnIn(HERE), null);
    assert.equal(hung().reserved, PAID);
    assert.equal(anna.balance(), left);
    const next = await awaitNext(world);
    const boris = await holder(world, BORIS);
    const second = { ...pin, sheet: next, strokes: DOT };
    assert.equal(await boris.ask(second), 'hung');
    assert.ok(world.tend({ ...asItIs(), fate: null }));
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.equal(hung().reserved, PAID);
    assert.equal(anna.balance(), left);
  });

  it('shows other strokes in place of the player’s, and gives theirs back', async () => {
    const { world, hung, asItIs } = await pinned();
    assert.ok(world.tend({ ...asItIs(), strokes: DOT }));
    assert.deepEqual(world.drawnIn(HERE), DOT);
    // All at one moment, yet a page has to hear each time that they changed.
    const { redrawn = 0, receipt } = hung();
    assert.ok(redrawn > receipt.at);
    assert.ok(!JSON.stringify(world.entries()).includes('points'));
    world.restart();
    assert.deepEqual(world.drawnIn(HERE), DOT);
    assert.ok(world.tend({ ...asItIs(), strokes: null }));
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.ok((hung().redrawn ?? 0) > redrawn);
  });

  it('does it once: said again, it changes nothing, then or once taken back', async () => {
    const { world, hung, asItIs } = await pinned();
    const hide = { ...asItIs(), fate: 'hidden' } as const;
    assert.ok(world.tend(hide));
    const once = hung();
    assert.equal(world.tend(hide), false);
    assert.deepEqual(hung(), once);
    assert.ok(world.tend({ ...asItIs(), fate: null }));
    assert.equal(world.tend(hide), false);
    assert.equal(hung().fate, undefined);
  });

  it('touches no drawing but the one it names', async () => {
    const { world, hung, asItIs } = await pinned();
    const hide = { ...asItIs(), fate: 'hidden' } as const;
    assert.equal(world.tend({ ...hide, room: roomKey(DEEP) }), false);
    world.forget(ANNA);
    assert.equal(world.tend(hide), false);
    const next = await awaitNext(world);
    const boris = await holder(world, BORIS);
    await boris.ask({ ...pin, sheet: next, strokes: DOT });
    assert.equal(world.tend(hide), false);
    assert.equal(hung().fate, undefined);
    assert.deepEqual(world.drawnIn(HERE), DOT);
  });

  it('leaves nothing of either drawing behind whoever deletes their data', async () => {
    const { world, asItIs } = await pinned();
    assert.ok(world.tend({ ...asItIs(), strokes: DOT }));
    world.forget(ANNA);
    assert.equal(world.drawnIn(HERE), null);
    assert.deepEqual(world.kept('drawn'), []);
  });
});
