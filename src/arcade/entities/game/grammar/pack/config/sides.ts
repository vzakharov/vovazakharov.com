import type { Side } from '../../../design';

/** How often the first of a pack comes from each side. It has no first to be across from. */
export const FIRST_SIDES = [
  ['at', 6],
  ['ahead', 2],
  ['flank', 1.5],
  ['behind', 1],
  ['corner', 0.5],
] as const satisfies ReadonlyArray<readonly [Side, number]>;

/** How often another of the pack does. */
export const NEXT_SIDES = [
  ['ahead', 3],
  ['across', 3],
  ['flank', 3],
  ['behind', 2],
  ['corner', 1],
  ['at', 1],
] as const satisfies ReadonlyArray<readonly [Side, number]>;
