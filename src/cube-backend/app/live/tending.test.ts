import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import type { Entry } from '@/cube/shared/backend-protocol';
import { priceOf, roomKey } from '@/cube/entities/world';

import {
  ANNA,
  awaitNext,
  BORIS,
  DOT,
  DRAWING,
  HERE,
  holder,
  littered,
  pin,
  restroom,
} from './jotting.test-kit';
import { DEEP } from './world.test-kit';

type Hung = Extract<Entry, { about: 'drawing' }>;

const PAID = priceOf('drawing', restroom.n);

/** A world where Anna has pinned `DRAWING` in the restroom, and how its entry stands. */
async function pinned() {
  const world = littered();
  const anna = await holder(world, ANNA);
  assert.equal(await anna.ask(pin), null);
  const hung = (): Hung => {
    const entry = world
      .entries()
      .find((each): each is Hung => each.about === 'drawing');
    assert.ok(entry);
    return entry;
  };
  /** What names the drawing as it stands now. */
  const asItIs = () => pick(hung(), 'room', 'seq');
  return { world, anna, hung, asItIs };
}

describe('tending a drawing', () => {
  it('retires it, its cubles given back, tells every open page, and takes that back', async () => {
    const { world, anna, hung, asItIs } = await pinned();
    const left = anna.balance() ?? 0;
    const boris = await world.signedIn(BORIS);
    assert.ok(world.tend({ ...asItIs(), fate: 'retired' }));
    assert.equal(hung().fate, 'retired');
    assert.equal(hung().reserved, 0);
    assert.equal(anna.balance(), left + PAID);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.partialDeepStrictEqual(boris.news('entries').at(-1)?.entries, [
      { about: 'drawing', room: HERE, fate: 'retired' },
    ]);
    assert.ok(world.tend({ ...asItIs(), fate: null }));
    assert.equal(hung().fate, undefined);
    // Hidden after that, it gives nothing back twice.
    assert.ok(world.tend({ ...asItIs(), fate: 'hidden' }));
    assert.equal(anna.balance(), left + PAID);
  });

  it('hides it from everybody, its cubles given back and its restroom still taken', async () => {
    const { world, anna, hung, asItIs } = await pinned();
    const left = anna.balance() ?? 0;
    assert.ok(world.tend({ ...asItIs(), fate: 'hidden' }));
    assert.equal(world.drawnIn(HERE), null);
    assert.equal(hung().reserved, 0);
    assert.equal(anna.balance(), left + PAID);
    assert.equal(hung().receipt.paid, PAID);
    const next = await awaitNext(world);
    const boris = await holder(world, BORIS);
    const second = { ...pin, sheet: next, strokes: DOT };
    assert.equal(await boris.ask(second), 'hung');
    assert.ok(world.tend({ ...asItIs(), fate: null }));
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    // Shown again and hidden again, it gives nothing back twice.
    assert.ok(world.tend({ ...asItIs(), fate: 'hidden' }));
    assert.equal(hung().reserved, 0);
    assert.equal(anna.balance(), left + PAID);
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
