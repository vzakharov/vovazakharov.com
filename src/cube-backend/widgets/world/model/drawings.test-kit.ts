import assert from 'node:assert/strict';

import { pick } from '@/kernel/shared/lib/collections';

import {
  type Drawing,
  type Hung,
  type Inked,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';
import { priceOf, restroomsFrom, roomKey } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { sheetIn } from '@/cube/features/happenings';

import { rolled } from '@/cube-backend/features/orders';
import { settingAt } from '@/cube-backend/features/orders/index.test-only';

import { DEEP, idOf, NOON, standing } from './world.test-kit';

export const ANNA = idOf(1);
export const BORIS = idOf(2);

const NOBODYS = new Map<string, number>();
export const PEN: Inked = { kind: 'ballpoint', ink: 0x10_40_80 };
export const DRAWING: Drawing = [
  { ...PEN, points: [10, 10, 60, 80, 120, 40] },
  { ...PEN, points: [300, 300] },
];
export const DOT: Drawing = [{ ...PEN, points: [1, 1] }];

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
export async function goneAfter({ at, beat }: Blown) {
  const setting = await settingAt(DEEP);
  let gone = at;
  while (sheetIn(setting, DEEP.n, gone / 1000, NOBODYS)?.beat === beat)
    gone += 1;
  return gone;
}

export const LOOSE = await sheetAfter(NOON);

export const SHEET = { room: roomKey(DEEP), ...pick(LOOSE, 'beat') };

/** Has `world` go on to when the sheet after `SHEET` comes into `DEEP`, and answers with that sheet. */
export async function awaitNext({ clock }: ReturnType<typeof standing>) {
  const next = await sheetAfter(await goneAfter(LOOSE));
  clock.now = next.at;
  return { ...SHEET, ...pick(next, 'beat') };
}

export const pickUp = {
  do: 'pick',
  what: 'haunted-sheet',
  room: roomKey(DEEP),
} as const;
export const pickPen = { ...pickUp, what: 'pen' } as const;

/** The first restroom south of `DEEP`, and a pin in it. */
export const restroom = (() => {
  const [near] = restroomsFrom(rolled, DEEP, 1);
  if (near === undefined) throw new Error('No restroom on the floor of DEEP');
  return near.room;
})();
export const HERE = roomKey(restroom);
export const pin = {
  do: 'pin',
  room: HERE,
  sheet: SHEET,
  strokes: DRAWING,
  licence: PIN_LICENCE,
} as const;

/** A creature out of a drawing in the restroom, pinned when no test pins one. */
export const ONE: Creature = {
  name: 'one',
  lines: { nose: { ...PEN, points: [5, 5, 9, 9] } },
  climbTakes: 10,
  leaves: { nose: 5 },
  strolls: null,
  whatItIs: 'One.',
  title: 'One',
  byline: 'The one',
  lede: 'One.',
  restroom: HERE,
  pinnedAt: 5000,
};

/** A world a sheet of paper has just come into `DEEP` of, where a pen lies for each player. */
export function littered() {
  const world = standing({
    pens: (room) =>
      roomKey(room) === roomKey(DEEP) ? { ...PEN, isWelcome: true } : null,
  });
  world.clock.now = LOOSE.at;
  return world;
}

/** A page of the player of public ID `id`, a sheet and a pen on them, in the restroom with `left` cubles. */
export async function holder(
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

/** Every drawing that hangs in `world`, in the order they were last written. */
export const hungIn = ({ entries }: ReturnType<typeof standing>): Hung[] =>
  entries().filter((entry): entry is Hung => entry.about === 'drawing');

/** A world where Anna has pinned `DRAWING` in the restroom, and how its entry stands. */
export async function pinned() {
  const world = littered();
  const anna = await holder(world, ANNA);
  assert.equal(await anna.ask(pin), null);
  const hung = (): Hung => {
    const entry = hungIn(world).find(({ room }) => room === HERE);
    assert.ok(entry);
    return entry;
  };
  /** What names the drawing as it stands now. */
  const asItIs = () => pick(hung(), 'room', 'seq');
  return { world, anna, hung, asItIs };
}
