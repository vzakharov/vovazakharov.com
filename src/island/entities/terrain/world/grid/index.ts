/**
 * The rings of latitude, north to south, that a sum of waves over the sphere is
 * worked out on, spaced so that the sums are exact, and the Legendre functions
 * that shape each wave from pole to pole. The sums are `spectrum`'s.
 */

export {
  LEGENDRE_00,
  legendreColumn,
  type LegendreRecursion,
  legendreRecursion,
  orderMajorSize,
} from './model/legendre';
export {
  cellArea,
  gaussLegendre,
  type RingGrid,
  ringGrid,
} from './model/sphere-grid';
