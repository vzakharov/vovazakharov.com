/** How many times its base price a thing costs on floor 2. */
const FLOOR_TWO_TIMES = 10_000_000;

/** How many times less each floor charges than the one above: the ratio of their rooms' volumes. */
const PER_FLOOR = 8;

/**
 * What a thing of `base` cubles costs on floor `n`, in whole cubles: `base`
 * on the deep floors, and `PER_FLOOR` times more for each floor up from where
 * the curve through floor 2 passes it. Every price in the world follows this
 * one curve, so all of them level out on the same floor.
 */
export const appreciated = (base: number, n: number): number =>
  Math.max(base, Math.round((base * FLOOR_TWO_TIMES) / PER_FLOOR ** (n - 2)));

const MATCHBOX_PRICE = 10;
const LIGHTING_FINE = 50;

/** What taking a matchbox on floor `n` costs, in whole cubles. */
export const matchboxPriceOf = (n: number): number =>
  appreciated(MATCHBOX_PRICE, n);

/** What setting a mannequin alight on floor `n` costs, in whole cubles. */
export const fineOf = (n: number): number => appreciated(LIGHTING_FINE, n);
