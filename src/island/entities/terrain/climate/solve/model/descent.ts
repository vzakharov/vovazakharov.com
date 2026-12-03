/**
 * Where the heat of tropical rain makes the air sink. Rain releases heat, and
 * a heat source off the equator drives descent to its west and poleward of it
 * — the monsoon–desert link, which dries the deserts beside a monsoon and the
 * coast downwind of a wet basin. Only rain beyond its latitude's mean counts:
 * a belt raining evenly round the world heats no side more than another.
 */
import { clamp01 } from '@/scene/shared/lib/ease';
import type { Gridded } from '@/scene/shared/lib/plane';

import { rowLatitude } from '../../circulation';

/** Rain counts as heat only within this far of the equator, degrees. */
const TROPICS = 30;
/** Rain this far above its latitude's mean, mm a year, heats fully. */
const FULL_HEAT_MM = 2000;
/**
 * The descent sits this far west of its heat, degrees of longitude: India's
 * monsoon sinks over Arabia and the eastern Sahara, not over the Ganges beside it.
 */
const WEST = 60;
/** The descent sits this far poleward of its heat, degrees of latitude. */
const POLEWARD = 10;
/** The half-sizes of the heat a cell feels, degrees of latitude and longitude. */
const REACH = [8, 15] as const;

/**
 * Each cell's descent, 0 to 1, from one season's `rain` (mm a year per cell):
 * the mean heat over the box `POLEWARD` equatorward and `WEST` east of it.
 */
export function descentOf(grid: Gridded, rain: Float32Array): Float32Array {
  const { rows, columns } = grid;
  const width = columns + 1;
  // A summed-area table of the heat, one spare row and column of zeros.
  const sums = new Float64Array((rows + 1) * width);
  for (let i = 0; i < rows; i += 1) {
    const tropical = Math.abs(rowLatitude(grid, i)) < TROPICS;
    let mean = 0;
    for (let j = 0; j < columns; j += 1) mean += rain[i * columns + j] ?? 0;
    mean /= columns;
    let run = 0;
    for (let j = 0; j < columns; j += 1) {
      const above = (rain[i * columns + j] ?? 0) - mean;
      run += tropical ? clamp01(above / FULL_HEAT_MM) : 0;
      sums[(i + 1) * width + j + 1] = (sums[i * width + j + 1] ?? 0) + run;
    }
  }
  const perDegreeRow = rows / 180;
  const perDegreeColumn = columns / 360;
  const halfRows = Math.round(REACH[0] * perDegreeRow);
  const halfColumns = Math.round(REACH[1] * perDegreeColumn);
  const west = Math.round(WEST * perDegreeColumn);
  const poleward = Math.round(POLEWARD * perDegreeRow);
  const box = (top: number, bottom: number, left: number, right: number) =>
    (sums[bottom * width + right] ?? 0) -
    (sums[top * width + right] ?? 0) -
    (sums[bottom * width + left] ?? 0) +
    (sums[top * width + left] ?? 0);
  const out = new Float32Array(rows * columns);
  for (let i = 0; i < rows; i += 1) {
    // Rows run south, so the equatorward heat is below a northern cell.
    const centre = i + (rowLatitude(grid, i) >= 0 ? poleward : -poleward);
    const top = Math.max(0, centre - halfRows);
    const bottom = Math.min(rows, centre + halfRows + 1);
    if (bottom <= top) continue;
    for (let j = 0; j < columns; j += 1) {
      const from = j + west - halfColumns;
      const to = j + west + halfColumns + 1;
      let heat = 0;
      // The box may wrap past the last column: split it at the seam.
      for (const [a, b] of [
        [from, to],
        [from - columns, to - columns],
        [from + columns, to + columns],
      ] as const) {
        const left = Math.max(0, a);
        const right = Math.min(columns, b);
        if (right > left) heat += box(top, bottom, left, right);
      }
      out[i * columns + j] = heat / ((bottom - top) * (to - from));
    }
  }
  return out;
}
