/**
 * The climate's equal-angle grid over the sphere: `rows` bands of latitude
 * from north to south and `columns` of longitude east from Greenwich, cell
 * `(i, j)` at `i · columns + j`, its centre at latitude `90 − (i + ½)·180/rows`
 * and east longitude `(j + ½)·360/columns`, in degrees. A texture's layout as
 * it stands.
 */
import type { Gridded } from '@/scene/shared/lib/plane';

/** A degree of latitude along the ground, km. */
export const KM_PER_DEGREE = 111.2;

/** Column `j` brought onto the grid, longitude wrapping. */
export const wrappedColumn = ({ columns }: Gridded, j: number): number =>
  ((j % columns) + columns) % columns;

/** Row `i`'s latitude, degrees. */
export const rowLatitude = ({ rows }: Gridded, i: number): number =>
  90 - ((i + 0.5) * 180) / rows;

/** Column `j`'s east longitude, degrees. */
export const columnLongitude = ({ columns }: Gridded, j: number): number =>
  ((j + 0.5) * 360) / columns;

/**
 * Channel `channel` of `values` (`stride` channels per cell) at fractional row
 * `r` and column `c`, bilinear between cell centres: rows held at the first
 * and last, columns wrapping.
 */
export function sampleCells(
  grid: Gridded,
  values: Float32Array,
  stride: number,
  channel: number,
  r: number,
  c: number,
): number {
  const { rows, columns } = grid;
  const held = Math.min(rows - 1, Math.max(0, r));
  const i = Math.min(rows - 2, Math.floor(held));
  const s = held - i;
  const j = Math.floor(c);
  const t = c - j;
  const j0 = wrappedColumn(grid, j);
  const j1 = (j0 + 1) % columns;
  const at = (row: number, column: number) =>
    values[(row * columns + column) * stride + channel] ?? Number.NaN;
  const north = at(i, j0) + (at(i, j1) - at(i, j0)) * t;
  const south = at(i + 1, j0) + (at(i + 1, j1) - at(i + 1, j0)) * t;
  return north + (south - north) * s;
}

/** The fractional row and column of latitude `lat` and east longitude `lon`, degrees. */
export const fractionalCell = (
  { rows, columns }: Gridded,
  lat: number,
  lon: number,
): readonly [row: number, column: number] => [
  ((90 - lat) * rows) / 180 - 0.5,
  (lon * columns) / 360 - 0.5,
];
