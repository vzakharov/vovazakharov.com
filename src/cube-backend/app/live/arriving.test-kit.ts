import { TAX_WAITS } from '@/cube/shared/backend-protocol';
import { type Room, roomKey, taxOf } from '@/cube/entities/world';

import { idOf, type Page, type standing, within } from './world.test-kit';

export const ANNA = idOf(1);

export const LEFT: Room = { n: 20, x: 300n, y: 300n };
export const FAR: Room = { n: 20, x: 340n, y: 300n };
/** The room of floor 1, which the island is about. */
export const FIRST: Room = { n: 1, x: 0n, y: 0n };
/** What the first one of an hour costs, and every trip to a room of one's own. */
export const TAX = taxOf({ on: 'teleportation' });

type World = ReturnType<typeof standing>;

/** Has `world` go on until whatever anybody owes has fallen due. */
export const waited = (world: World): void => {
  world.elapse(TAX_WAITS / 3600);
};

/** Has `page` arrive as its `arrive` does, and stay until whatever is owed for that has fallen due. */
export async function stays(
  world: World,
  page: Page,
  ...where: Parameters<Page['arrive']>
): Promise<void> {
  await page.arrive(...where);
  waited(world);
}

/** Has `page` begin its walk on the island. */
export const lands = async (page: Page): Promise<void> =>
  page.hear(
    JSON.stringify({
      pose: within(FIRST),
      ashore: true,
      arrived: roomKey(FIRST),
    }),
  );

/** What `page` was told of paying, each time it was. */
export const paidBy = (page: Page): number[] =>
  page.news('taxed').map(({ price }) => price);

/** A player on a page of `world` with far more cubles than the tax, last known in `LEFT`. */
export async function known(world: World) {
  const anna = await world.signedIn(ANNA);
  await anna.stand(LEFT);
  await anna.ask({ do: 'free', count: TAX + 1000 });
  return { anna, had: anna.balance() ?? 0 };
}
