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
 * the curve through floor 2 passes it, each `charming`. Every price in the
 * world follows this one curve, so all of them level out on the same floor.
 */
export const appreciated = (base: number, n: number): number =>
  charming(Math.max(base, (base * FLOOR_TWO_TIMES) / PER_FLOOR ** (n - 2)));

const MATCH_PRICE = 1;

/**
 * How many matches a matchbox costs by itself: about as many loose ones lie in
 * the world to every box.
 */
const BOX_IN_MATCHES = 6;

const LIGHTING_FINE = 50;

const SHEET_PRICE = 9;

/** Over a sheet's, since a pen outlasts any number of them. */
const PEN_PRICE = 19;

const PIN_PRICE = 999;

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

/** What taking `count` loose matches on floor `n` costs, in whole cubles. */
export const matchesPriceOf = (n: number, count: number): number =>
  count * appreciated(MATCH_PRICE, n);

/** What taking a matchbox on floor `n` costs with `count` matches in it, in whole cubles. */
export const matchboxPriceOf = (n: number, count: number): number =>
  matchesPriceOf(n, BOX_IN_MATCHES + count);

/** What setting a mannequin alight on floor `n` costs, in whole cubles. */
export const fineOf = (n: number): number => appreciated(LIGHTING_FINE, n);

/** What picking up a sheet of paper on floor `n` costs, in whole cubles: jotting on it is free. */
export const sheetPriceOf = (n: number): number => appreciated(SHEET_PRICE, n);

/** What taking a pen on floor `n` costs, in whole cubles: drawing with it is free. */
export const penPriceOf = (n: number): number => appreciated(PEN_PRICE, n);

/** What pinning a drawing in a restroom of floor `n` costs, in whole cubles. */
export const pinPriceOf = (n: number): number => appreciated(PIN_PRICE, n);
