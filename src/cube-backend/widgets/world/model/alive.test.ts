import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOBODYS_ID } from '@/cube/shared/backend-protocol';
import { priceOf, roomKey } from '@/cube/entities/world';
import { asDrawing, type Creature, homeOf } from '@/cube/features/creatures';

import { rolled } from '@/cube-backend/features/orders';

import {
  ANNA,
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
} from './drawings.test-kit';
import { standing } from './world.test-kit';

const homeRoom = homeOf(rolled, ONE, () => false);
const HOME = roomKey(homeRoom);

/** A world awake with `creatures`. */
function awake(...creatures: Creature[]) {
  const world = standing();
  world.made.creatures = creatures;
  world.restart();
  return world;
}

/** The world of `pinned`, awake again with a creature of its drawing. */
async function alive() {
  const { world, ...its } = await pinned();
  const { receipt } = its.hung();
  world.made.creatures = [{ ...ONE, pinnedAt: receipt.at }];
  world.restart();
  return { world, receipt, ...its };
}

/** A world with `ONE`'s drawing in it, and how to have that said to be `by` somebody. */
function unsigned() {
  const world = awake(ONE);
  const hung = () => hungIn(world)[0];
  const signs = (by: string) =>
    world.tend({ room: HOME, seq: hung()?.seq ?? -1, by });
  return { world, hung, signs };
}

describe('the drawing of a creature nobody pinned here', () => {
  it('hangs at its home as nobody’s, once, its lines from the code', () => {
    const world = awake(ONE);
    const { lines, pinnedAt: at } = ONE;
    const hung = hungIn(world);
    assert.partialDeepStrictEqual(hung, [
      {
        room: HOME,
        receipt: { by: NOBODYS_ID, paid: 0, at },
        reserved: 0,
        creature: 'one',
      },
    ]);
    assert.deepEqual(world.drawnIn(HOME), asDrawing(lines));
    assert.deepEqual(world.kept('drawn'), []);
    world.restart();
    assert.deepEqual(hungIn(world), hung);
  });

  it('hangs elsewhere where its home is taken', async () => {
    const world = littered();
    const anna = await holder(world, ANNA, priceOf('drawing', homeRoom.n));
    await anna.stand(homeRoom);
    assert.equal(await anna.ask({ ...pin, room: HOME }), null);
    world.made.creatures = [ONE, { ...ONE, name: 'other' }];
    world.restart();
    const hung = hungIn(world);
    assert.equal(hung.length, 3);
    assert.equal(new Set(hung.map(({ room }) => room)).size, 3);
    assert.deepEqual(world.drawnIn(HOME), DRAWING);
  });

  it('comes down with the creature', () => {
    const world = awake(ONE);
    world.made.creatures = [];
    world.restart();
    assert.partialDeepStrictEqual(world.entries(), [{ about: 'undone' }]);
    assert.equal(world.drawnIn(HOME), null);
  });

  it('hides like any other, and takes no strokes but the code’s', () => {
    const world = awake(ONE);
    const asItIs = () => ({ room: HOME, seq: hungIn(world)[0]?.seq ?? -1 });
    assert.equal(world.tend({ ...asItIs(), strokes: DOT }), 'living');
    assert.equal(world.tend({ ...asItIs(), fate: 'hidden' }), null);
    assert.equal(world.drawnIn(HOME), null);
    world.restart();
    assert.equal(hungIn(world).length, 1);
    assert.equal(world.tend({ ...asItIs(), fate: null }), null);
    assert.deepEqual(world.drawnIn(HOME), asDrawing(ONE.lines));
  });
});

describe('signing the drawing of a creature nobody pinned here', () => {
  it('says whose it is from then on, to open pages too, and takes that back', async () => {
    const { world, hung, signs } = unsigned();
    const boris = await world.signedIn(BORIS);
    const before = hung();
    assert.equal(signs(ANNA), null);
    const receipt = { ...before?.receipt, by: ANNA };
    assert.deepEqual(hung(), { ...before, receipt, seq: hung()?.seq });
    assert.partialDeepStrictEqual(boris.news('entries').at(-1)?.entries, [
      { about: 'drawing', room: HOME, receipt: { by: ANNA } },
    ]);
    world.restart();
    assert.equal(hung()?.receipt.by, ANNA);
    assert.deepEqual(world.drawnIn(HOME), asDrawing(ONE.lines));
    assert.equal(signs(NOBODYS_ID), null);
    assert.deepEqual(hung()?.receipt, before?.receipt);
  });

  it('takes it from no player for another', () => {
    const { hung, signs } = unsigned();
    assert.equal(signs(ANNA), null);
    assert.equal(signs(BORIS), 'signed');
    assert.equal(hung()?.receipt.by, ANNA);
  });

  it('lasts as long as their data does, and the creature', async () => {
    const { world, hung, signs } = unsigned();
    await world.signedIn(ANNA);
    assert.equal(signs(ANNA), null);
    world.forget(ANNA);
    assert.equal(hung()?.receipt.by, NOBODYS_ID);
    assert.equal(signs(BORIS), null);
    world.made.creatures = [];
    world.restart();
    assert.deepEqual(hungIn(world), []);
  });

  it('is for no drawing nothing climbs out of', async () => {
    const { world, hung, asItIs } = await pinned();
    const before = hung();
    for (const by of [BORIS, NOBODYS_ID])
      assert.equal(world.tend({ ...asItIs(), by }), 'unmade');
    assert.deepEqual(hung(), before);
  });
});

describe('the drawing of a creature its player pinned here', () => {
  it('stays where it is with its cubles written off, its lines from the code', async () => {
    const { world, receipt, hung } = await alive();
    assert.partialDeepStrictEqual(hung(), { receipt, reserved: 0 });
    assert.equal(hungIn(world).length, 1);
    assert.deepEqual(world.drawnIn(HERE), asDrawing(ONE.lines));
  });

  it('is not another drawing pinned there at another moment', async () => {
    const { world, hung } = await pinned();
    const before = hung();
    world.made.creatures = [{ ...ONE, pinnedAt: before.receipt.at + 1 }];
    world.restart();
    assert.deepEqual(hung(), before);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.equal(hungIn(world).length, 2);
  });

  it('is its player’s again without the creature, its strokes theirs', async () => {
    const { world, hung } = await alive();
    world.made.creatures = [];
    world.restart();
    assert.equal(hung().creature, undefined);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
  });

  it('stays when they delete their data, as nobody’s, and keeps no strokes', async () => {
    const { world, receipt, hung } = await alive();
    world.forget(BORIS);
    assert.deepEqual(hung().receipt, receipt);
    world.forget(ANNA);
    assert.deepEqual(hung().receipt, { ...receipt, by: NOBODYS_ID });
    assert.deepEqual(world.drawnIn(HERE), asDrawing(ONE.lines));
    assert.deepEqual(world.kept('drawn'), []);
    const named = world
      .entries()
      .filter(
        (entry) =>
          entry.about !== 'undone' && JSON.stringify(entry).includes(ANNA),
      );
    assert.deepEqual(named, []);
  });
});
