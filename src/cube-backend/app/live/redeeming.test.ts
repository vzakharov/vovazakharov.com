import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Drawing,
  PIN_LICENCE,
  TAX_WAITS,
} from '@/cube/shared/backend-protocol';
import { restroomsFrom, type Room, roomKey } from '@/cube/entities/world';
import { pensOf } from '@/cube/features/cubons';
import type { Creature } from '@/cube/features/happenings';

import { FAR, known, LEFT, paidBy, TAX, waited } from './arriving.test-kit';
import {
  ANNA,
  BORIS,
  granted,
  ID,
  OTHER_ID,
  shared,
  THERE,
  THERE_KEY,
} from './cubons.test-kit';
import { rolled } from './floor';
import { DOT, hungIn } from './jotting.test-kit';
import { DEEP, NOON, standing, within } from './world.test-kit';

const redeem = { do: 'redeem', cubon: ID } as const;
const SHEET = { room: THERE_KEY, beat: 0 };

const strokesOf = (cubon: string): Drawing =>
  pensOf(cubon).map((pen, nth) => ({ ...pen, points: [nth, nth] }));

const pinIn = (room: Room, strokes = strokesOf(ID)) =>
  ({
    do: 'pin',
    room: roomKey(room),
    sheet: SHEET,
    strokes,
    licence: PIN_LICENCE,
  }) as const;

describe('redeeming a cubon', () => {
  it('has it be a sheet, and its player in the restroom with it, for nothing', async () => {
    const { world, anna } = await granted();
    const had = anna.balance();
    assert.equal(await anna.ask(redeem), null);
    assert.deepEqual(anna.cubons(), []);
    assert.deepEqual(anna.sheets(), [{ ...SHEET, cubon: ID }]);
    assert.deepEqual(anna.news('owed').at(-1)?.owed, {
      on: 'teleportation',
      price: TAX,
      waitsMs: 1000 * TAX_WAITS,
      back: within(DEEP),
      isWaived: true,
    });
    waited(world);
    assert.equal(anna.news('owed').at(-1)?.owed, null);
    assert.deepEqual(paidBy(anna), []);
    assert.equal(anna.balance(), had);
    // Where they are known to be is what lets them do anything there.
    assert.equal(await anna.ask(pinIn(THERE)), null);
  });

  it('leaves the way back open for as long as a tax waits', async () => {
    const { world, anna } = await granted();
    await anna.ask(redeem);
    assert.equal(await anna.ask({ do: 'back' }), null);
    assert.equal(await anna.ask(pinIn(THERE)), 'too-far');
    assert.deepEqual(anna.sheets(), [{ ...SHEET, cubon: ID }]);
    waited(world);
    assert.equal(await anna.ask({ do: 'back' }), 'nothing-there');
  });

  it('is the one trip that is free: the one before it is paid for, and the next costs as the first', async () => {
    const world = standing();
    const { anna, had } = await known(world);
    assert.equal(world.grant({ to: ANNA, cubons: [ID] }), null);
    await anna.arrive(FAR);
    assert.equal(await anna.ask(redeem), null);
    assert.deepEqual(paidBy(anna), [TAX]);
    world.elapse(1.5);
    await anna.arrive(LEFT);
    waited(world);
    assert.deepEqual(paidBy(anna), [TAX, TAX]);
    assert.equal(anna.balance(), had - 2 * TAX);
  });

  it('is for whoever holds it, once, and with no other sheet of the kind on them', async () => {
    const { world, anna } = await granted(ID, OTHER_ID);
    const boris = await world.signedIn(BORIS);
    assert.equal(await boris.ask(redeem), 'no-cubon');
    const link = await shared(anna);
    assert.equal(await anna.ask(redeem), null);
    assert.equal(await anna.ask(redeem), 'no-cubon');
    assert.equal(await boris.ask({ do: 'claim', claim: link }), 'claimed');
    const other = { ...redeem, cubon: OTHER_ID };
    assert.equal(await anna.ask(other), 'one-sheet');
    assert.equal(await anna.ask(pinIn(THERE)), null);
    assert.equal(await anna.ask(other), null);
  });

  it('takes nobody anywhere who is there already', async () => {
    const { anna } = await granted();
    await anna.stand(THERE);
    assert.equal(await anna.ask(redeem), null);
    assert.deepEqual(anna.news('owed'), []);
  });
});

describe('pinning the sheet of a cubon', () => {
  it('costs nothing, in any restroom of the cheapest floors, and nothing is reserved', async () => {
    const { world, anna } = await granted();
    const had = anna.balance();
    await anna.ask(redeem);
    const [, near] = restroomsFrom(rolled, THERE, 2);
    assert.ok(near !== undefined);
    await anna.stand(near.room);
    assert.equal(await anna.ask(pinIn(near.room)), null);
    assert.equal(anna.balance(), had);
    assert.deepEqual(anna.sheets(), []);
    const [hung] = hungIn(world);
    assert.deepEqual(hung?.receipt, { by: ANNA, paid: 0, at: NOON });
    assert.deepEqual([hung.reserved, hung.cubon], [0, ID]);
    assert.deepEqual(world.drawnIn(roomKey(near.room)), strokesOf(ID));
  });

  it('is told by the drawing until its player deletes their data, even one a creature is out of', async () => {
    const { world, anna } = await granted();
    await anna.ask(redeem);
    await anna.stand(THERE);
    assert.equal(await anna.ask(pinIn(THERE)), null);
    const creature: Creature = {
      name: 'one',
      lines: { nose: { kind: 'pencil', ink: 0, points: [5, 5, 9, 9] } },
      climbTakes: 10,
      leaves: { nose: 5 },
      strolls: null,
      whatItIs: 'One.',
      restroom: THERE_KEY,
      pinnedAt: NOON,
    };
    world.made.creatures = [creature];
    world.restart();
    assert.partialDeepStrictEqual(hungIn(world)[0], {
      creature: 'one',
      cubon: ID,
    });
    world.forget(ANNA);
    assert.ok(!JSON.stringify(world.entries()).includes(ID));
  });

  it('takes the pens of that cubon and no other, whatever its player carries', async () => {
    const { anna } = await granted();
    await anna.ask(redeem);
    const others = strokesOf(OTHER_ID);
    assert.equal(await anna.ask(pinIn(THERE, others)), 'no-pen');
    assert.equal(await anna.ask(pinIn(THERE, DOT)), 'no-pen');
  });

  it('is not to be had where a drawing costs more', async () => {
    const { anna } = await granted();
    await anna.ask(redeem);
    const [high] = restroomsFrom(rolled, { n: 9, x: 0n, y: 0n }, 1);
    assert.ok(high !== undefined);
    await anna.stand(high.room);
    assert.equal(await anna.ask(pinIn(high.room)), 'too-high');
  });
});

/** A link of Anna's, and a page nobody has signed in on that stands in the restroom it leads to. */
async function opened() {
  const { world, anna } = await granted();
  const link = { do: 'claim', claim: await shared(anna) } as const;
  const page = world.page();
  await page.ask({ do: 'hello', since: 0 });
  await page.stand(THERE);
  const signsIn = async () =>
    page.ask({
      do: 'hello',
      since: 0,
      session: await world.sessionOf(BORIS),
    });
  return { world, page, link, signsIn };
}

describe('claiming a cubon where its restroom is', () => {
  it('leaves whoever signed in there a way back to where they had been', async () => {
    const { world, page, link, signsIn } = await opened();
    const before = await world.signedIn(BORIS);
    await before.stand(DEEP);
    before.close();
    await signsIn();
    assert.equal(await page.ask(link), null);
    const owed = page.news('owed').at(-1)?.owed;
    assert.deepEqual(owed?.back, within(DEEP));
    assert.equal(owed.isWaived, true);
    assert.equal(await page.ask({ do: 'back' }), null);
  });

  it('leaves none to whoever is new here, or has walked on by then', async () => {
    const newHere = await opened();
    await newHere.signsIn();
    assert.equal(await newHere.page.ask(newHere.link), null);
    assert.deepEqual(newHere.page.news('owed'), []);

    const walked = await opened();
    const before = await walked.world.signedIn(BORIS);
    await before.stand(DEEP);
    before.close();
    await walked.signsIn();
    await walked.page.stand({ ...THERE, x: THERE.x + 1n });
    assert.equal(await walked.page.ask(walked.link), null);
    assert.deepEqual(walked.page.news('owed'), []);
  });
});
