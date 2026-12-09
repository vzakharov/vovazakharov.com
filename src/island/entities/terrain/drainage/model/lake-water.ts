import { sphereToFace, type Vec3 } from '@/island/shared/globe';

import { cellAt, cellPoint } from './drainage-grid';
import { cellSlot, type RiverNetwork } from './network';

/** How much of a lake's water shows at a place, 0 to 1, and how deep it is there over the ground, metres. */
export type LakeShown = { readonly shows: number; readonly column: number };

/** A cell beyond every lake and rim: no water, and further from it than a rim. */
const DRY: LakeShown = { shows: -1, column: 0 };

/**
 * What a cell's centre gives the water about it: a lake cell's the ground's
 * depth under the shore, showing whole; a rim cell's none, showing at half.
 */
function heldAt(network: RiverNetwork, cell: number): LakeShown {
  const { lakeCells, lakeShores, lakeGrounds, rimCells } = network;
  const slot = cellSlot(lakeCells, cell);
  if (slot >= 0) {
    const column = (lakeShores[slot] ?? 0) - (lakeGrounds[slot] ?? 0);
    return { shows: 1, column: Math.max(column, 0) };
  }
  return cellSlot(rimCells, cell) >= 0 ? { shows: 0, column: 0 } : DRY;
}

/**
 * A lake's water at the point `du` and `dv` of a cell's step off `cell`'s
 * centre (each in `[-0.5, 0.5]`), blended from the four cell centres around
 * it: so a lake is as deep as its ground and shallows into its rim, the water
 * fading out by the rim's outer edge.
 */
export function lakeShown(
  network: RiverNetwork,
  cell: number,
  du: number,
  dv: number,
): LakeShown {
  const level = network.gridLevel;
  const su = du < 0 ? -1 : 1;
  const sv = dv < 0 ? -1 : 1;
  const next = (u: number, v: number) =>
    heldAt(network, cellAt(level, cellPoint(level, cell, u, v)));
  const centres = [
    heldAt(network, cell),
    next(su, 0),
    next(0, sv),
    next(su, sv),
  ];
  const wu = Math.abs(du);
  const wv = Math.abs(dv);
  const weights = [(1 - wu) * (1 - wv), wu * (1 - wv), (1 - wu) * wv, wu * wv];
  const blend = (of: (held: LakeShown) => number) =>
    centres.reduce((sum, held, k) => sum + of(held) * (weights[k] ?? 0), 0);
  return {
    shows: Math.min(Math.max(blend(({ shows }) => shows) + 0.5, 0), 1),
    column: blend(({ column }) => column),
  };
}

/**
 * The lake water a unit direction lies under: the height it stands at and
 * `lakeShown` there, or `null` outside every lake and rim cell. The water
 * covers only the ground there that lies under that height.
 */
export function lakeWaterAt(
  network: RiverNetwork,
  p: Vec3,
): (LakeShown & { readonly level: number }) | null {
  const level = network.gridLevel;
  const cell = cellAt(level, p);
  const lake = cellSlot(network.lakeCells, cell);
  const rim = lake >= 0 ? -1 : cellSlot(network.rimCells, cell);
  if (lake < 0 && rim < 0) return null;
  const shore = lake >= 0 ? network.lakeShores[lake] : network.rimShores[rim];
  const side = 2 ** level;
  const { u, v } = sphereToFace(p);
  const within = (r: number) => {
    const at = ((r + 1) / 2) * side;
    return at - Math.min(side - 1, Math.max(0, Math.floor(at))) - 0.5;
  };
  return {
    level: shore ?? 0,
    ...lakeShown(network, cell, within(u), within(v)),
  };
}
