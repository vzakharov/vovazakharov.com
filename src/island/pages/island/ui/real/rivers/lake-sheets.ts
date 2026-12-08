import { R, type Vec3 } from '@/island/shared/globe';
import {
  cellPoint,
  lakeShown,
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

/**
 * Every lake of a network as level sheets of water at its shore's height, one
 * per cell under it and per cell of its rim, so the fine ground's own relief
 * draws the shoreline where it climbs out of the water, as it draws the sea's;
 * how deep the water is and how much of it shows are `lakeShown`'s.
 * `LAKE_FLOATS` a vertex, and 32-bit indices.
 */
export function lakeSheets(network: RiverNetwork) {
  const {
    gridLevel: level,
    lakeCells,
    lakeShores,
    rimCells,
    rimShores,
  } = network;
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
    for (let j = 0; j < side; j += 1) {
      for (let i = 0; i < side; i += 1) {
        const du = i / CUTS - 0.5;
        const dv = j / CUTS - 0.5;
        const { shows, column } = lakeShown(network, cell, du, dv);
        const p: Vec3 = cellPoint(level, cell, du, dv);
        const high = p.map((x) => Math.fround(x * (R + shore)));
        const low = p.map((x, axis) => x * (R + shore) - (high[axis] ?? 0));
        vertices.set(
          [...high, ...low, shore, column, shows],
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
