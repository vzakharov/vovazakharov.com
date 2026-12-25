import type { Payable } from '@/cube/shared/backend-protocol';

/** How many times its base price a thing costs on floor 2. */
const FLOOR_TWO_TIMES = 10_000_000;

/** How many times less each floor charges than the one above: the ratio of their rooms' volumes. */
const PER_FLOOR = 8;

/**
 * `price` as a shop would put it: to two figures, and to the ten where that is
 * coarser, less one, so that it ends in nines. One under ten is only made
 * whole: there the one off would be most of it, and off a match all of it.
 */
function charming(price: number): number {
  if (price < 10) return Math.round(price);
  const step = Math.max(10, 10 ** (Math.floor(Math.log10(price)) - 1));
  return Math.round(price / step) * step - 1;
}

/**
 * What a thing of `base` cubles costs on floor `n`, in whole cubles: `base`
 * on the deep floors, and `PER_FLOOR` times more for each floor up from where
 * the curve through floor 2 passes it, each `charming`.
 */
export const appreciated = (base: number, n: number): number =>
  charming(Math.max(base, (base * FLOOR_TWO_TIMES) / PER_FLOOR ** (n - 2)));

/**
 * What one of each thing cubles can buy costs on the deep floors, before its
 * price is rounded: a `find` is priced by the match, and jotting on a sheet and
 * drawing with a pen are free.
 */
const BASES: Record<Payable, number> = {
  room: 100,
  find: 1,
  mannequin: 50,
  'haunted-sheet': 50,
  pen: 5,
  drawing: 999,
};

/** `count` of a thing bought on floor `n`: one where it does not say, and none where it is a gift. */
export type Purchase = readonly [of: Payable, n: number, count?: number];

/**
 * What a purchase costs, in whole cubles. Whatever is sold in the world is
 * priced here, so that all of it is dearer the higher the floor, along one
 * curve, and levels out on the same one.
 */
export const priceOf = (...[of, n, count = 1]: Purchase): number =>
  count * appreciated(BASES[of], n);

/**
 * How many matches a matchbox costs by itself: about as many loose ones lie in
 * the world to every box.
 */
export const BOX_IN_MATCHES = 6;

/** The teleportation tax on coming to a room of one's own, in whole cubles, the same on every floor. */
export const HOME_TAX = 10;

const MOST_TAX = 50;

/**
 * The teleportation tax on coming anywhere else that no walk, hole or portal
 * could have brought one, in whole cubles, the same on every floor: higher by
 * a trip home for each of the `paid` paid lately.
 */
export const teleportTaxAfter = (paid: number): number =>
  Math.min(HOME_TAX * (paid + 1), MOST_TAX);

/**
 * What coming back from a death costs, in whole cubles, the same on every
 * floor. With a match and a mannequin set alight on the deep floors it makes a
 * day's gift, and it is over `HOME_TAX`, or dying would be the cheapest way
 * home.
 */
export const RESURRECTION_TAX = 50;
