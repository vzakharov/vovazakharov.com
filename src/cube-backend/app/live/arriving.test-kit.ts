import { TAX_WAITS } from '@/cube/shared/backend-protocol';
import { type Room, teleportTaxAfter } from '@/cube/entities/world';

import { idOf, type standing } from './world.test-kit';

export const ANNA = idOf(1);

export const LEFT: Room = { n: 20, x: 300n, y: 300n };
export const FAR: Room = { n: 20, x: 340n, y: 300n };
/** What the first one of an hour costs. */
export const TAX = teleportTaxAfter(0);

type World = ReturnType<typeof standing>;

/** Has `world` go on until whatever anybody owes has fallen due. */
export const waited = (world: World): void => {
  world.elapse(TAX_WAITS / 3600);
};

/** What `page` was told of paying, each time it was. */
export const paidBy = (
  page: Awaited<ReturnType<World['signedIn']>>,
): number[] => page.news('taxed').map(({ price }) => price);

/** A player on a page of `world` with `extra` cubles more than the tax, last known in `LEFT`. */
export async function known(world: World, extra = 1000) {
  const anna = await world.signedIn(ANNA);
  await anna.stand(LEFT);
  await anna.ask({ do: 'free', count: TAX + extra });
  return { anna, had: anna.balance() ?? 0 };
}
