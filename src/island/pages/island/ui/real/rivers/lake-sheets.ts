import { R, type Vec3 } from '@/island/shared/globe';
import {
  cellAt,
  cellPoint,
  type RiverNetwork,
} from '@/island/entities/terrain';

/**
 * Floats a lake's vertex holds, as `LakeVertex` reads them: its place from the
 * planet's centre in metres, as the float nearest each coordinate and what
 * that float leaves over; the height the water stands at; how deep it is over
 * the ground, metres; and how much of it shows, 0 to 1.
 */
export const LAKE_FLOATS = 9;

/** Quads along each side of a cell's sheet: few enough metres of sag under the sphere. */
const CUTS = 4;

/** What a cell gives the sheets at its centre: how much water shows, and how deep it is. */
type Held = { readonly shows: number; readonly column: number };

/** A cell beyond every lake and rim: no water, and further from it than a rim. */
const DRY: Held = { shows: -1, column: 0 };

/**
 * What `centres` — a cell's own, the next along u, along v and across the
 * corner — give a point `du` and `dv` off the cell's centre toward them.
 */
function blended(centres: readonly Held[], du: number, dv: number): Held {
  const wu = Math.abs(du);
  const wv = Math.abs(dv);
  const weights = [(1 - wu) * (1 - wv), wu * (1 - wv), (1 - wu) * wv, wu * wv];
  const blend = (of: (h: Held) => number) =>
    centres.reduce((sum, h, k) => sum + of(h) * (weights[k] ?? 0), 0);
  return {
    shows: blend(({ shows }) => shows),
    column: blend(({ column }) => column),
  };
}

/**
 * Every lake of a network as level sheets of water at its shore's height, one
 * per cell under it and per cell of its rim, so the fine ground's own relief
 * draws the shoreline where it climbs out of the water, as it draws the sea's.
 * The water's depth and how much of it shows are set at each cell's centre —
 * a lake cell's the ground's depth under the shore, showing whole; a rim
 * cell's none, showing at half — and spread across the cells between centres,
 * so a lake is as deep as its ground and shallows into its rim, the water
 * fading out by the rim's outer edge. `LAKE_FLOATS` a vertex, and 32-bit
 * indices.
 */
export function lakeSheets({
  gridLevel: level,
  lakeCells,
  lakeShores,
  lakeGrounds,
  rimCells,
  rimShores,
}: RiverNetwork) {
  const held = new Map<number, Held>();
  for (const [slot, cell] of lakeCells.entries()) {
    const column = (lakeShores[slot] ?? 0) - (lakeGrounds[slot] ?? 0);
    held.set(cell, { shows: 1, column: Math.max(column, 0) });
  }
  for (const cell of rimCells) held.set(cell, { shows: 0, column: 0 });
  const at = (cell: number, du: number, dv: number): Held =>
    held.get(cellAt(level, cellPoint(level, cell, du, dv))) ?? DRY;

  const sheet =
    (shores: Float32Array) =>
    (cell: number, slot: number): readonly [number, number] => [
      cell,
      shores[slot] ?? 0,
    ];
  const sheets = [
    ...Array.from(lakeCells, sheet(lakeShores)),
    ...Array.from(rimCells, sheet(rimShores)),
  ];
  const side = CUTS + 1;
  const vertices = new Float32Array(sheets.length * side * side * LAKE_FLOATS);
  const indices = new Uint32Array(sheets.length * CUTS * CUTS * 6);
  for (const [n, [cell, shore]] of sheets.entries()) {
    // The centres around each quarter of the cell.
    const own = held.get(cell) ?? DRY;
    const quarters = [-1, 1].flatMap((sv) =>
      [-1, 1].map((su) => [
        own,
        at(cell, su, 0),
        at(cell, 0, sv),
        at(cell, su, sv),
      ]),
    );
    for (let j = 0; j < side; j += 1) {
      for (let i = 0; i < side; i += 1) {
        const du = i / CUTS - 0.5;
        const dv = j / CUTS - 0.5;
        const centres = quarters[(dv < 0 ? 0 : 2) + (du < 0 ? 0 : 1)] ?? [];
        const { shows, column } = blended(centres, du, dv);
        const p: Vec3 = cellPoint(level, cell, du, dv);
        const high = p.map((x) => Math.fround(x * (R + shore)));
        const low = p.map((x, axis) => x * (R + shore) - (high[axis] ?? 0));
        vertices.set(
          [
            ...high,
            ...low,
            shore,
            column,
            Math.min(Math.max(shows + 0.5, 0), 1),
          ],
          ((n * side + j) * side + i) * LAKE_FLOATS,
        );
      }
    }
    for (let j = 0; j < CUTS; j += 1) {
      for (let i = 0; i < CUTS; i += 1) {
        const a = (n * side + j) * side + i;
        const b = a + side;
        indices.set(
          [a, a + 1, b, b, a + 1, b + 1],
          ((n * CUTS + j) * CUTS + i) * 6,
        );
      }
    }
  }
  return { vertices, indices };
}
