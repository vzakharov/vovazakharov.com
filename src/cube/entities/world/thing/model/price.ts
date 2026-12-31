import type { Payable, Tax } from '@/cube/shared/backend-protocol';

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

/** Whether nothing costs less on any other floor than it does on floor `n`. */
export const isCheapest = (n: number): boolean =>
  FLOOR_TWO_TIMES <= PER_FLOOR ** (n - 2);

/**
 * What one of each thing cubles can buy costs on the deep floors, before its
 * price is rounded: a `find` is priced by the match.
 */
const BASES: Record<Payable, number> = {
  room: 100,
  find: 1,
  mannequin: 50,
  'haunted-sheet': 50,
  pen: 5,
  drawing: 500,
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

/**
 * What each tax takes the `first` time, in whole cubles, and the `most` it
 * climbs to by as much with every time after it lately. A tax is on what a
 * player does rather than on a thing, so it is the same on every floor.
 */
const RATES: Record<Tax, { first: number; most: number }> = {
  // On coming where no walk, hole or portal could have brought one.
  teleportation: { first: 10, most: 50 },
  // With a match and a mannequin set alight on the deep floors it makes a day's
  // gift, and it is over a trip home, or dying would be the cheapest way there.
  resurrection: { first: 50, most: 50 },
};

/**
 * A tax to be taken from somebody, who has paid it so many times `lately`: none
 * where it does not say, as on a trip to a room of one's own.
 */
export type Levy = { on: Tax; lately?: number };

/** What a tax costs, in whole cubles. */
export function taxOf({ on, lately = 0 }: Levy): number {
  const { first, most } = RATES[on];
  return Math.min(first * (lately + 1), most);
}

/** The most a player may pay for a thing, in whole cubles, and still be taken a tax with it. */
const TAXED_UP_TO = 100;

/** Whether a tax a player owes is let go of once they have paid `price` for something: beside so much it is not worth a word. */
export const isTaxWaived = (price: number): boolean => price > TAXED_UP_TO;
