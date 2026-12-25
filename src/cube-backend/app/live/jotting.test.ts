import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import type { Drawing, Inked } from '@/cube/shared/backend-protocol';
import { priceOf, restroomBy, type Room, roomKey } from '@/cube/entities/world';
import { sheetIn } from '@/cube/features/happenings';

import { rolled, settingAt, WIRE_S } from './floor';
import { DEEP, FIRST_GIFT, idOf, NOON, standing } from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

const NOBODYS = new Map<string, number>();
const PEN: Inked = { kind: 'ballpoint', ink: 0x10_40_80 };
const DRAWING: Drawing = [
  { ...PEN, points: [10, 10, 60, 80, 120, 40] },
  { ...PEN, points: [300, 300] },
];
const DOT: Drawing = [{ ...PEN, points: [1, 1] }];

/** When, past `from`, a sheet of paper comes into `DEEP`, and the beat it is. */
async function sheetAfter(from: number) {
  const setting = await settingAt(DEEP);
  for (let at = from; ; at += 1000) {
    const sheet = sheetIn(setting, DEEP.n, at / 1000, NOBODYS);
    if (sheet !== null) return { at, ...pick(sheet, 'beat') };
  }
}

type Blown = Awaited<ReturnType<typeof sheetAfter>>;

/** When the sheet of `beat`, there `at` a moment, is in `DEEP` no more. */
async function goneAfter({ at, beat }: Blown) {
  const setting = await settingAt(DEEP);
  let gone = at;
  while (sheetIn(setting, DEEP.n, gone / 1000, NOBODYS)?.beat === beat)
    gone += 1;
  return gone;
}

const LOOSE = await sheetAfter(NOON);

/** Has `world` go on to when the sheet after `LOOSE` comes into `DEEP`, and answers with that sheet. */
async function awaitNext({ clock }: ReturnType<typeof standing>) {
  const next = await sheetAfter(await goneAfter(LOOSE));
  clock.now = next.at;
  return next;
}

const pickUp = {
  do: 'pick',
  what: 'haunted-sheet',
  room: roomKey(DEEP),
} as const;
const pickPen = { ...pickUp, what: 'pen' } as const;

/** The restroom nearest `DEEP` by its block, and a pin in it. */
const restroom = (() => {
  const near = restroomBy(rolled, DEEP);
  if (near === null) throw new Error('No restroom on the floor of DEEP');
  return near.room;
})();
const HERE = roomKey(restroom);
const SHEET = { room: roomKey(DEEP), ...pick(LOOSE, 'beat') };
const pin = {
  do: 'pin',
  room: HERE,
  sheet: SHEET,
  strokes: DRAWING,
} as const;

/** A world a sheet of paper has just come into `DEEP` of, where a pen lies for each player. */
function littered() {
  const world = standing({
    pens: (room) =>
      roomKey(room) === roomKey(DEEP) ? { ...PEN, isWelcome: true } : null,
  });
  world.clock.now = LOOSE.at;
  return world;
}

/** A page of the player of public ID `id`, a sheet and a pen on them, in the restroom with `left` cubles. */
async function holder(
  world: ReturnType<typeof standing>,
  id: string,
  left = priceOf('drawing', restroom.n),
) {
  const page = await world.signedIn(id);
  await page.stand(DEEP);
  const price = priceOf('haunted-sheet', DEEP.n);
  const spare = left + price - (page.balance() ?? 0);
  assert.ok(spare > 0);
  await page.ask({ do: 'free', count: spare });
  assert.equal(await page.ask(pickUp), null);
  assert.equal(await page.ask(pickPen), null);
  assert.equal(page.balance(), left);
  await page.stand(restroom);
  return page;
}

describe('picking a sheet up', () => {
  it('takes it from the room for everybody, and puts it in the hand that paid', async () => {
    const world = littered();
    const anna = await world.signedIn(ANNA);
    const boris = await world.signedIn(BORIS);
    assert.equal(await anna.ask(pickUp), 'too-far');
    await anna.stand(DEEP);
    await boris.stand(DEEP);
    assert.equal(await anna.ask(pickUp), null);
    const paid = priceOf('haunted-sheet', DEEP.n);
    assert.equal(anna.balance(), FIRST_GIFT - paid);
    assert.deepEqual(anna.sheets(), [SHEET]);
    const receipt = { by: ANNA, paid, ...pick(LOOSE, 'at') };
    const [heard] = boris.news('entries').at(-1)?.entries ?? [];
    assert.partialDeepStrictEqual(heard, {
      about: 'haunted-sheet',
      ...SHEET,
      receipt,
    });
    assert.equal(await boris.ask(pickUp), 'nothing-there');
    assert.equal(boris.balance(), FIRST_GIFT);
  });

  it('adds the room’s next one to those already held, for the same price', async () => {
    const world = littered();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    await anna.ask(pickUp);
    assert.equal(await anna.ask(pickUp), 'nothing-there');
    const next = { ...SHEET, ...pick(await awaitNext(world), 'beat') };
    assert.equal(await anna.ask(pickUp), null);
    assert.deepEqual(anna.sheets(), [SHEET, next]);
    assert.equal(
      anna.balance(),
      FIRST_GIFT - 2 * priceOf('haunted-sheet', DEEP.n),
    );
  });

  it('is too late once the sheet is gone, some seconds aside', async () => {
    const world = littered();
    const { clock, signedIn } = world;
    const gone = await goneAfter(LOOSE);
    const anna = await signedIn(ANNA);
    await anna.stand(DEEP);
    clock.now = gone + WIRE_S * 1000 + 1;
    assert.equal(await anna.ask(pickUp), 'nothing-there');
    clock.now = gone + WIRE_S * 1000 - 1;
    assert.equal(await anna.ask(pickUp), null);
  });
});

describe('picking a pen up', () => {
  const pen = { room: roomKey(DEEP), ...PEN };

  it('takes it from the room for everybody, and keeps its ink with whoever paid', async () => {
    const world = standing({ pens: () => PEN });
    const anna = await world.signedIn(ANNA);
    const boris = await world.signedIn(BORIS);
    assert.equal(await anna.ask(pickPen), 'too-far');
    await anna.stand(DEEP);
    await boris.stand(DEEP);
    assert.equal(await anna.ask(pickPen), null);
    const paid = priceOf('pen', DEEP.n);
    assert.equal(anna.balance(), FIRST_GIFT - paid);
    assert.deepEqual(anna.pens(), [pen]);
    const taken = world.entries().find(({ about }) => about === 'pen');
    const receipt = { by: ANNA, paid };
    assert.partialDeepStrictEqual(taken, { ...pick(pen, 'room'), receipt });
    assert.equal(await boris.ask(pickPen), 'nothing-there');
    // Another room's joins it.
    const next: Room = { ...DEEP, x: DEEP.x + 1n };
    assert.equal(await anna.ask({ ...pickPen, room: roomKey(next) }), null);
    assert.deepEqual(anna.pens(), [pen, { room: roomKey(next), ...PEN }]);
  });

  it('gives each player their first, once, and tells nobody', async () => {
    const world = littered();
    const given = async (id: string) => {
      const page = await world.signedIn(id);
      await page.stand(DEEP);
      assert.equal(await page.ask(pickPen), null);
      assert.deepEqual(page.pens(), [pen]);
      assert.equal(page.balance(), FIRST_GIFT);
      assert.equal(await page.ask(pickPen), 'nothing-there');
    };
    await given(ANNA);
    await given(BORIS);
    assert.ok(world.entries().every(({ about }) => about !== 'pen'));
  });

  it('finds nothing where no pen lies', async () => {
    const anna = await standing().signedIn(ANNA);
    await anna.stand(DEEP);
    assert.equal(await anna.ask(pickPen), 'nothing-there');
  });
});

describe('pinning a drawing', () => {
  it('hangs it for good, its price held for the day it comes alive', async () => {
    const world = littered();
    const anna = await holder(world, ANNA);
    assert.equal(await anna.ask(pin), null);
    assert.equal(anna.balance(), 0);
    assert.deepEqual(anna.sheets(), []);
    const paid = priceOf('drawing', restroom.n);
    const hung = world.entries().find(({ about }) => about === 'drawing');
    assert.partialDeepStrictEqual(hung, {
      about: 'drawing',
      room: HERE,
      receipt: { by: ANNA, paid },
      reserved: paid,
    });
    assert.ok(!JSON.stringify(world.entries()).includes('strokes'));
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    world.restart();
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
    assert.equal(world.drawnIn(roomKey(DEEP)), null);
  });

  it('is of one drawing to a restroom, whoever comes with the next', async () => {
    const world = littered();
    const anna = await holder(world, ANNA);
    await anna.ask(pin);
    const next = { ...SHEET, ...pick(await awaitNext(world), 'beat') };
    const boris = await holder(world, BORIS);
    const second = { ...pin, sheet: next, strokes: DOT };
    assert.equal(await boris.ask(second), 'hung');
    assert.equal(boris.balance(), priceOf('drawing', restroom.n));
    assert.deepEqual(boris.sheets(), [next]);
    assert.deepEqual(world.drawnIn(HERE), DRAWING);
  });

  it('takes the sheet it is on, and leaves the player the rest', async () => {
    const world = littered();
    const anna = await holder(world, ANNA);
    await anna.ask({ do: 'free', count: priceOf('haunted-sheet', DEEP.n) });
    const next = { ...SHEET, ...pick(await awaitNext(world), 'beat') };
    await anna.stand(DEEP);
    assert.equal(await anna.ask(pickUp), null);
    await anna.stand(restroom);
    assert.equal(await anna.ask({ ...pin, sheet: next }), null);
    assert.deepEqual(anna.sheets(), [SHEET]);
  });

  it('comes off the wall with whoever deletes their data, and leaves it to the next', async () => {
    const world = littered();
    const anna = await holder(world, ANNA);
    await anna.ask(pin);
    world.forget(ANNA);
    assert.equal(world.drawnIn(HERE), null);
    assert.deepEqual(
      world.entries().map(({ about }) => about),
      ['undone', 'undone', 'undone'],
    );
    const next = { ...SHEET, ...pick(await awaitNext(world), 'beat') };
    const boris = await holder(world, BORIS);
    const second = { ...pin, sheet: next, strokes: DOT };
    assert.equal(await boris.ask(second), null);
    assert.deepEqual(world.drawnIn(HERE), DOT);
  });

  it('is of what the player’s own pens draw alone', async () => {
    const world = littered();
    const anna = await holder(world, ANNA);
    const pinning = async (other: Inked) =>
      anna.ask({
        ...pin,
        strokes: [...DRAWING, { ...other, points: [1, 1] }],
      });
    assert.equal(await pinning({ ...PEN, ink: PEN.ink + 1 }), 'no-pen');
    assert.equal(await pinning({ ...PEN, kind: 'crayon' }), 'no-pen');
    assert.equal(anna.balance(), priceOf('drawing', restroom.n));
    assert.equal(world.drawnIn(HERE), null);
  });

  it('takes a sheet of one’s own, its price in full, and a restroom around', async () => {
    const world = littered();
    const bare = await world.signedIn(BORIS);
    await bare.stand(restroom);
    assert.equal(await bare.ask(pin), 'no-sheet');
    const anna = await holder(world, ANNA, priceOf('drawing', restroom.n) - 1);
    assert.equal(await anna.ask(pin), 'short');
    assert.deepEqual(anna.sheets(), [SHEET]);
    assert.equal(world.drawnIn(HERE), null);
    await anna.ask({ do: 'free', count: 1 });
    const far: Room = { ...restroom, x: restroom.x + 5n };
    assert.equal(await anna.ask({ ...pin, room: roomKey(far) }), 'too-far');
    await anna.stand(DEEP);
    assert.equal(
      await anna.ask({ ...pin, room: roomKey(DEEP) }),
      'nothing-there',
    );
    await anna.stand(restroom);
    assert.equal(await anna.ask(pin), null);
  });
});
