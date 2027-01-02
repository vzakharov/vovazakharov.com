import assert from 'node:assert/strict';

import {
  type Cubon,
  type Drawing,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';
import { type Room, roomKey } from '@/cube/entities/world';
import { pensOf, restroomOf } from '@/cube/features/cubons';

import { rolled } from '@/cube-backend/features/orders';

import { DEEP, idOf, type Page, standing } from './world.test-kit';

export const ANNA = idOf(1);
export const BORIS = idOf(2);
export const VERA = idOf(3);

export const ID = '101-0';
export const OTHER_ID = '101-1';
/** The cubon of `ID` as it is granted. */
export const CUBON: Cubon = { id: ID, passed: 0 };

/** The restroom the cubon of `ID` brings its player to, where nothing hangs yet. */
export const THERE: Room = restroomOf(rolled, ID, () => false);
export const THERE_KEY = roomKey(THERE);

/** The sheet the cubon of `ID` becomes. */
export const SHEET = { room: THERE_KEY, beat: 0 };

/** A drawing that takes every pen of `cubon`. */
export const strokesOf = (cubon: string): Drawing =>
  pensOf(cubon).map((pen, nth) => ({ ...pen, points: [nth, nth] }));

export const redeem = { do: 'redeem', cubon: ID } as const;

/** The order to pin that sheet in `room`. */
export const pinIn = (room: Room, strokes = strokesOf(ID)) =>
  ({
    do: 'pin',
    room: roomKey(room),
    sheet: SHEET,
    strokes,
    licence: PIN_LICENCE,
  }) as const;

/** A world where Anna, who stands in `DEEP`, has just been granted `cubons`. */
export async function granted(...cubons: string[]) {
  const world = standing();
  const anna = await world.signedIn(ANNA);
  await anna.stand(DEEP);
  const ids = cubons.length === 0 ? [ID] : cubons;
  assert.equal(world.grant({ to: ANNA, cubons: ids }), null);
  return { world, anna };
}

/** The claim `page` gets on `cubon` of its player's. */
export async function shared(page: Page, cubon = CUBON): Promise<string> {
  assert.equal(await page.ask({ do: 'share', cubon }), null);
  const claim = page.news('answer').at(-1)?.claim;
  assert.ok(claim !== undefined);
  return claim;
}
