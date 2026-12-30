import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { type Hung, NOBODYS_ID } from '@/cube/shared/backend-protocol';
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
<<<<<<< HEAD:src/cube-backend/widgets/world/model/tending.test.ts
} from './drawings.test-kit';
import { DEEP } from './world.test-kit';

type Hung = Extract<Entry, { about: 'drawing' }>;
=======
} from './jotting.test-kit';
import { DEEP, LOT, ownerOf, standing } from './world.test-kit';
>>>>>>> origin/main:src/cube-backend/app/live/tending.test.ts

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

describe('a copy of another world’s drawing', () => {
  const adopted = { from: 'live', pinnedAt: 5000, strokes: DRAWING };
  const adopt = { room: HERE, seq: null, adopted };

  it('hangs in a preview as that very drawing, nobody’s, and comes down again', () => {
    const world = standing();
    assert.ok(world.tend(adopt));
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    const [hung] = world.entries();
    assert.partialDeepStrictEqual(hung, {
      about: 'drawing',
      room: HERE,
      receipt: { by: NOBODYS_ID, paid: 0, at: 5000 },
      reserved: 0,
      from: 'live',
    });
    assert.equal(world.tend(adopt), false);
    const { seq = null } = hung ?? {};
    const redrawn = { ...adopted, redrawn: 6000, strokes: DOT };
    assert.ok(world.tend({ ...adopt, seq, adopted: redrawn }));
    assert.deepEqual(world.drawnIn(HERE), DOT);
    const later = world.entries()[0]?.seq ?? null;
    assert.ok(world.tend({ ...adopt, seq: later, adopted: null }));
    assert.equal(world.drawnIn(HERE), null);
    assert.partialDeepStrictEqual(world.entries(), [{ about: 'undone' }]);
  });

  it('hangs neither on the live site, nor over a player’s, nor in a room one bought', async () => {
    assert.equal(standing({ isLive: true }).tend(adopt), false);
    const { world, hung, asItIs } = await pinned();
    const before = hung();
    assert.equal(world.tend({ ...asItIs(), adopted }), false);
    assert.equal(world.tend({ ...asItIs(), adopted: null }), false);
    assert.deepEqual(hung(), before);
    const other = standing();
    await ownerOf(other, ANNA, 0);
    assert.equal(other.tend({ ...adopt, room: roomKey(LOT) }), false);
  });
});

/** The world of `pinned`, awake again with a creature of its drawing. */
async function alive() {
  const { world, anna, ...its } = await pinned();
  const { receipt } = its.hung();
  world.made.creatures = [{ restroom: HERE, pinnedAt: receipt.at }];
  world.restart();
  return { world, receipt, ...its };
}

describe('a drawing a creature climbs out of', () => {
  it('has its cubles written off as the world wakes, and no other has', async () => {
    const { world, receipt, hung } = await alive();
    assert.equal(hung().reserved, 0);
    assert.deepEqual(hung().receipt, receipt);
    const other = await pinned();
    other.world.made.creatures = [{ restroom: HERE, pinnedAt: receipt.at + 1 }];
    other.world.restart();
    assert.equal(other.hung().reserved, PAID);
    assert.equal(world.entries().length, other.world.entries().length);
  });

  it('stays when its player deletes their data, as nobody’s', async () => {
    const { world, receipt, hung } = await alive();
    world.forget(ANNA);
    assert.deepEqual(hung().receipt, { ...receipt, by: NOBODYS_ID });
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.ok(
      world
        .entries()
        .every(
          (entry) =>
            entry.about === 'undone' || !JSON.stringify(entry).includes(ANNA),
        ),
    );
  });

  it('then keeps only the strokes it is shown with', async () => {
    const { world, asItIs } = await alive();
    assert.ok(world.tend({ ...asItIs(), strokes: DOT }));
    world.forget(ANNA);
    assert.deepEqual(world.drawnIn(HERE), DOT);
    assert.ok(world.tend({ ...asItIs(), strokes: null }));
    assert.deepEqual(world.drawnIn(HERE), DOT);
  });
});
