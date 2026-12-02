/**
 * The ground as the air feels it: heights averaged over `RANGE_KM`, so a
 * mountain range lifts the air and casts its rain shadow while a single hill,
 * which the air flows round, does neither.
 */
import type { Gridded } from '@/scene/shared/lib/plane';

import { rowLatitude } from '../../circulation';

const KM_PER_DEGREE = 111.2;
/** The half-width of the ground the air feels at once, km. */
const RANGE_KM = 250;
/** Box passes: three make the box's average a near-Gaussian one. */
const PASSES = 3;

/** One box pass along each row, `reach(i)` cells either side, wrapping. */
function alongRows(
  { rows, columns }: Gridded,
  field: Float32Array,
  reach: (i: number) => number,
): Float32Array {
  const out = new Float32Array(field.length);
  for (let i = 0; i < rows; i += 1) {
    const r = reach(i);
    const row = i * columns;
    let sum = 0;
    for (let k = -r; k <= r; k += 1)
      sum += field[row + (((k % columns) + columns) % columns)] ?? 0;
    for (let j = 0; j < columns; j += 1) {
      out[row + j] = sum / (2 * r + 1);
      sum +=
        (field[row + ((j + r + 1) % columns)] ?? 0) -
        (field[row + ((((j - r) % columns) + columns) % columns)] ?? 0);
    }
  }
  return out;
}

/** One box pass down each column, `reach` rows either side, held at the poles. */
function alongColumns(
  { rows, columns }: Gridded,
  field: Float32Array,
  reach: number,
): Float32Array {
  const out = new Float32Array(field.length);
  const held = (i: number) => Math.min(rows - 1, Math.max(0, i));
  for (let j = 0; j < columns; j += 1) {
    let sum = 0;
    for (let k = -reach; k <= reach; k += 1)
      sum += field[held(k) * columns + j] ?? 0;
    for (let i = 0; i < rows; i += 1) {
      out[i * columns + j] = sum / (2 * reach + 1);
      sum +=
        (field[held(i + reach + 1) * columns + j] ?? 0) -
        (field[held(i - reach) * columns + j] ?? 0);
    }
  }
  return out;
}

/** `height` (metres per cell) averaged over `RANGE_KM`. */
export function reliefOf(grid: Gridded, height: Float32Array): Float32Array {
  const { rows, columns } = grid;
  const rowKm = (KM_PER_DEGREE * 180) / rows;
  const down = Math.max(0, Math.round(RANGE_KM / rowKm / PASSES));
  const across = (i: number) =>
    Math.min(
      Math.floor(columns / 4),
      Math.round(
        RANGE_KM /
          (rowKm *
            Math.max(0.05, Math.cos((rowLatitude(grid, i) * Math.PI) / 180))) /
          PASSES,
      ),
    );
  let out = height;
  for (let k = 0; k < PASSES; k += 1)
    out = alongColumns(grid, alongRows(grid, out, across), down);
  return out;
}
