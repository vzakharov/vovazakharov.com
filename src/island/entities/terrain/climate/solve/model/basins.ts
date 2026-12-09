/**
 * What the climate reads off a world's land mask beyond the point itself:
 * which side of an ocean a place is on, and how much land heats the tropics
 * at each longitude.
 */
import type { Gridded } from '@/scene/shared/lib/plane';

import {
  convergenceLatitude,
  KM_PER_DEGREE,
  rowLatitude,
  wrappedColumn,
} from '../../circulation';
/** How far a basin's side reaches into it, km. */
const SIDE_REACH_KM = 1500;
/** How far a basin's side reaches inland, km. */
const INLAND_REACH_KM = 3000;
/** Each this many metres of ridge between a place and its coast fades that coast's side by e. */
const BLOCKING_METRES = 300;
/** A land cell's side is averaged with the land this many rows north and south of it. */
const SIDE_SMOOTHING_ROWS = 4;
/** A sea this wide along its latitude, km, carries a full gyre. */
const GYRE_WIDTH_KM = 3000;
/** The half-width in longitude of the land that pulls a convergence, degrees. */
const MONSOON_WINDOW = 20;
/**
 * The band whose land pulls the convergence, degrees from the equator: the
 * heat lows sit over the subtropics' land, so a continent behind a tropical
 * coast pulls the rain across it, as Asia's does over India.
 */
const MONSOON_BAND = [10, 40] as const;
/** How far inland a warm sea's summer air reaches, km. */
const SEAWARD_REACH_KM = 1500;
/** A sea with eastness above this faces a cold current, which feeds no monsoon. */
const COLD_SIDE = 0.3;

/**
 * Each cell's run along its row to the nearest cell of the other kind (land
 * for a sea cell, sea for land), westward and eastward, in cells; `Infinity`
 * when the row holds no cell of the other kind.
 */
function runs(land: Uint8Array, columns: number, row: number) {
  const west = new Float64Array(columns).fill(Infinity);
  const east = new Float64Array(columns).fill(Infinity);
  const kind = (j: number) => land[row * columns + (j % columns)] ?? 0;
  // Twice round the ring, so a run crossing longitude 0 is counted whole.
  for (let k = 0; k < 2 * columns; k += 1) {
    const j = k % columns;
    const before = (j + columns - 1) % columns;
    west[j] = kind(before) === kind(j) ? (west[before] ?? Infinity) + 1 : 1;
    const back = columns - 1 - j;
    const after = (back + 1) % columns;
    east[back] = kind(after) === kind(back) ? (east[after] ?? Infinity) + 1 : 1;
  }
  return { west, east };
}

/**
 * Each cell's eastness, `−1` to `1`, as `currentAnomaly` and `windAt` read
 * it. A sea cell is `+1` beside land to its east — the basin's east side —
 * and `−1` beside land to its west, near 0 mid-ocean, and damped where its
 * sea is too narrow for a gyre. A land cell takes the sides of the seas
 * beside it, faded inland: a west coast faces a basin's east side.
 */
export function basinEastness(
  grid: Gridded,
  land: Uint8Array,
  relief: Float32Array,
): Float32Array {
  const { rows, columns } = grid;
  const out = new Float32Array(rows * columns);
  for (let i = 0; i < rows; i += 1)
    out.set(rowEastness(grid, land, relief, i), i * columns);
  const reach = SIDE_SMOOTHING_ROWS;
  const smoothed = Float32Array.from(out);
  for (let i = 0; i < rows; i += 1)
    for (let j = 0; j < columns; j += 1) {
      if (land[i * columns + j] !== 1) continue;
      let sum = 0;
      let count = 0;
      for (
        let k = Math.max(0, i - reach);
        k <= Math.min(rows - 1, i + reach);
        k += 1
      ) {
        if (land[k * columns + j] !== 1) continue;
        sum += out[k * columns + j] ?? 0;
        count += 1;
      }
      smoothed[i * columns + j] = sum / count;
    }
  return smoothed;
}

/**
 * Each land cell's highest relief between it and the coast to its west, and
 * to its east, along its row, m; 0 on the sea.
 */
function crests(
  land: Uint8Array,
  relief: Float32Array,
  columns: number,
  row: number,
) {
  const west = new Float64Array(columns);
  const east = new Float64Array(columns);
  const at = (j: number) =>
    land[row * columns + j] === 1 ? (relief[row * columns + j] ?? 0) : 0;
  for (let k = 0; k < 2 * columns; k += 1) {
    const j = k % columns;
    west[j] = Math.max(
      at(j) && (west[(j + columns - 1) % columns] ?? 0),
      at(j),
    );
    const back = columns - 1 - j;
    east[back] = Math.max(
      at(back) && (east[(back + 1) % columns] ?? 0),
      at(back),
    );
  }
  return { west, east };
}

function rowEastness(
  grid: Gridded,
  land: Uint8Array,
  relief: Float32Array,
  i: number,
): Float32Array {
  const { columns } = grid;
  const cellKm =
    (KM_PER_DEGREE * 360 * Math.cos((rowLatitude(grid, i) * Math.PI) / 180)) /
    columns;
  const { west, east } = runs(land, columns, i);
  const crest = crests(land, relief, columns, i);
  const fade = (cells: number) => Math.exp(-(cells * cellKm) / SIDE_REACH_KM);
  const inland = (cells: number, over: number) =>
    Math.exp(-(cells * cellKm) / INLAND_REACH_KM - over / BLOCKING_METRES);
  const sea = (j: number) => {
    const w = west[j] ?? Infinity;
    const e = east[j] ?? Infinity;
    const width = Math.min(1, ((w + e) * cellKm) / GYRE_WIDTH_KM);
    return (fade(e) - fade(w)) * (Number.isFinite(w + e) ? width : 0);
  };
  const out = new Float32Array(columns);
  for (let j = 0; j < columns; j += 1) {
    if (land[i * columns + j] !== 1) {
      out[j] = sea(j);
      continue;
    }
    const w = west[j] ?? Infinity;
    const e = east[j] ?? Infinity;
    if (!Number.isFinite(w)) continue;
    const westSea = wrappedColumn(grid, j - w);
    const eastSea = (j + e) % columns;
    const side =
      sea(westSea) * inland(w - 1, crest.west[j] ?? 0) +
      sea(eastSea) * inland(e - 1, crest.east[j] ?? 0);
    out[j] = Math.max(-1, Math.min(1, side));
  }
  return out;
}

/**
 * Each land cell's nearness, 0 to 1, to a warm sea on its equatorward side:
 * the first sea cell down its column toward the equator, faded over
 * `SEAWARD_REACH_KM`, and 0 where that sea is a basin's cold east side. The
 * summer's heat low draws that sea's air inland, as the Bay of Bengal's
 * reaches the Ganges and the Gulf of Mexico's the Plains.
 */
export function warmSeaward(
  grid: Gridded,
  land: Uint8Array,
  eastness: Float32Array,
): Float32Array {
  const { rows, columns } = grid;
  const rowKm = (KM_PER_DEGREE * 180) / rows;
  const out = new Float32Array(rows * columns);
  for (let i = 0; i < rows; i += 1) {
    const toward = rowLatitude(grid, i) > 0 ? 1 : -1;
    for (let j = 0; j < columns; j += 1) {
      if (land[i * columns + j] !== 1) continue;
      const sea = firstSea(grid, land, i, j, toward);
      if (sea === undefined) continue;
      const n = sea * columns + j;
      if ((eastness[n] ?? 0) > COLD_SIDE) continue;
      out[i * columns + j] = Math.exp(
        -(Math.abs(sea - i) * rowKm) / SEAWARD_REACH_KM,
      );
    }
  }
  return out;
}

/**
 * The row of the first sea cell from `(i, j)` stepping `toward` (`+1` south,
 * `−1` north), looking no further than `SEAWARD_REACH_KM` times three.
 */
function firstSea(
  { rows, columns }: Gridded,
  land: Uint8Array,
  i: number,
  j: number,
  toward: number,
): number | undefined {
  const reach = Math.round(
    (3 * SEAWARD_REACH_KM * rows) / (KM_PER_DEGREE * 180),
  );
  for (let step = 0; step <= reach; step += 1) {
    const k = i + toward * step;
    if (k < 0 || k >= rows) return undefined;
    if (land[k * columns + j] !== 1) return k;
  }
  return undefined;
}

/**
 * The convergence's latitude per column in each season, degrees: index 0 the
 * northern summer, 1 the southern, `columns` each, from the share of land in
 * the summer hemisphere's `MONSOON_BAND` within `MONSOON_WINDOW` of the column.
 */
export function convergenceByColumn(
  grid: Gridded,
  land: Uint8Array,
): readonly [Float32Array, Float32Array] {
  const { rows, columns } = grid;
  const window = Math.round((MONSOON_WINDOW * columns) / 360);
  const inSeason = (season: number) => {
    const perColumn = new Float64Array(columns);
    let cells = 0;
    for (let i = 0; i < rows; i += 1) {
      const lat = rowLatitude(grid, i) * season;
      if (lat <= MONSOON_BAND[0] || lat > MONSOON_BAND[1]) continue;
      cells += 1;
      for (let j = 0; j < columns; j += 1)
        perColumn[j] = (perColumn[j] ?? 0) + (land[i * columns + j] ?? 0);
    }
    const out = new Float32Array(columns);
    for (let j = 0; j < columns; j += 1) {
      let sum = 0;
      for (let k = -window; k <= window; k += 1)
        sum += perColumn[(j + k + columns) % columns] ?? 0;
      const share = sum / (cells * (2 * window + 1));
      out[j] = convergenceLatitude(season, share);
    }
    return out;
  };
  return [inSeason(1), inSeason(-1)];
}
