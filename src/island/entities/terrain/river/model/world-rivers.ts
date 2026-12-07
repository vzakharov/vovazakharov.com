import type { Vec3 } from '@/island/shared/globe';

import { buildClimate, climateAt } from '../../climate';
import {
  buildDrainage,
  carved,
  cellCentre,
  cellCount,
  cellEdge,
  cellGrounds,
  type Drainage,
  NOWHERE,
  type RiverNetwork,
  riverNetwork,
  SECONDS_A_YEAR,
  settled,
  shed,
  worldBends,
} from '../../drainage';
import { type CoastDistance, heightAtSphere } from '../../height';

/** The climate that rains on the rivers is solved on cells this many degrees across. */
const CLIMATE_DEGREES = 3;
/** The ground the climate reads is drawn without bends shorter than this, metres. */
const CLIMATE_CUT_METRES = 50_000;
/** The part of a cell's bends that scales its fall across flat ground. */
const WANDER_PART = 1000;
/** The level the land is counted at before the drainage grid's is chosen. */
const COUNT_LEVEL = 6;
/** The drainage grid is the finest, up to `FINEST_DRAINAGE`, holding at most this many cells of land. */
const LAND_CELLS = 150_000;
const FINEST_DRAINAGE = 10;
/** A river is carved from the water the land's mean runoff gathers over this many cells, and from `LEAST_RIVER` m³/s at least. */
const RIVER_CELLS = 30;
const LEAST_RIVER = 10;
/** A river's course keeps to, and its water settles onto, the ground drawn without bends shorter than this, metres. */
const SETTLE_CUT = 60;

/** The finest drainage grid whose land stays within `LAND_CELLS`. */
function drainageLevel(coast: CoastDistance): number {
  let land = 0;
  const cut = cellEdge(COUNT_LEVEL);
  for (let cell = 0; cell < cellCount(COUNT_LEVEL); cell += 1)
    if (coast(cellCentre(COUNT_LEVEL, cell), cut) > 0) land += 1;
  const finer = Math.floor(Math.log2(LAND_CELLS / Math.max(1, land)) / 2);
  return Math.min(FINEST_DRAINAGE, Math.max(COUNT_LEVEL, COUNT_LEVEL + finer));
}

/** What a year's land sheds into the sea, metres over the land. */
function meanRunoff(
  { receiver, ground, discharge, order }: Drainage,
  edge: number,
) {
  let toSea = 0;
  for (const cell of order) {
    const to = receiver[cell] ?? NOWHERE;
    if (to !== NOWHERE && (ground[to] ?? 0) <= 0) toSea += discharge[cell] ?? 0;
  }
  return (toSea * SECONDS_A_YEAR) / Math.max(1, order.length * edge ** 2);
}

/** A world's waters: its drainage, on the grid at the network's level, and the rivers the land's height reads. */
type WorldRivers = {
  readonly drainage: Drainage;
  readonly network: RiverNetwork;
};

/** What a caller may fix of a world's rivers: the drainage grid's level, and how deep a hollow must be to hold a lake, metres. */
type RiverChoices = {
  readonly level?: number;
  readonly lakeDepth?: number;
};

/**
 * The rivers of world `world`, whose coast is `coast` and whose ground
 * `heightAtSphere` draws from `seed`: rained on by the world's own climate,
 * solved coarsely, on a drainage grid at `level` — by default the finest the
 * world's land affords. The same for the same world wherever it is built,
 * which is what lets every tile worker and the eye's own thread carve the
 * same valleys.
 */
export function worldRivers(
  world: string,
  coast: CoastDistance,
  seed: number,
  { level = drainageLevel(coast), lakeDepth }: RiverChoices = {},
): WorldRivers {
  const edge = cellEdge(level);
  const table = buildClimate(
    (p) => heightAtSphere(coast, seed, p, CLIMATE_CUT_METRES),
    CLIMATE_DEGREES,
  );
  const bends = worldBends(world);
  const drainage = buildDrainage(
    cellGrounds(level, (p) => heightAtSphere(coast, seed, p, edge), coast),
    level,
    {
      wander: (cell) => bends(cell, WANDER_PART),
      shed: (p, standing) => {
        const { rain, temperature, snowLine } = climateAt(table, p, standing);
        const split = shed(rain, temperature);
        return standing > snowLine ? { ...split, loss: 0 } : split;
      },
      ...(lakeDepth !== undefined && { lakeDepth }),
    },
  );
  const least = Math.max(
    LEAST_RIVER,
    (RIVER_CELLS * edge ** 2 * meanRunoff(drainage, edge)) / SECONDS_A_YEAR,
  );
  const fine = (p: Vec3) => heightAtSphere(coast, seed, p, SETTLE_CUT);
  return {
    drainage,
    network: settled(riverNetwork(drainage, level, world, least, fine), fine),
  };
}

/**
 * Metres above sea level over direction `p` once the rivers of `network` have
 * cut their valleys: `heightAtSphere`'s ground at the detail cut `finest`,
 * lowered by `carved`.
 */
export const landHeight = (
  network: RiverNetwork,
  coast: CoastDistance,
  seed: number,
  p: Vec3,
  finest = 0,
): number => carved(network, p, heightAtSphere(coast, seed, p, finest), finest);
