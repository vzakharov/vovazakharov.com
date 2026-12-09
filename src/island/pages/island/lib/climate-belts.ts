import type { Gridded } from '@/scene/shared/lib/plane';

import { latLonToUnit } from '@/island/shared/globe';
import {
  type Biome,
  BIOMES,
  type buildClimate,
  climateAt,
} from '@/island/entities/terrain';

import { LAND_PALETTE, linearOf, type Rgb } from './land-colour';

/** A belt's land from afar, and what it does to the temperate belt's forest. */
type Belt = {
  /** Its open ground, linear. */
  readonly ground: Rgb;
  /** Its canopy from over it, linear. */
  readonly canopy: Rgb;
  /** The share of the forest the country expects that it keeps, 0 treeless. */
  readonly keeps: number;
  /** The cover it adds between that forest's stands, 1 a closed canopy. */
  readonly closes: number;
  /** How dry its upland is, 0 a moor's heath to 1 its own bare ground. */
  readonly dry: number;
};

const { broadleaf, conifer, snow } = LAND_PALETTE;

/**
 * Every belt but the temperate one, which is the land's own look: the
 * meadow, forest and moor the bands draw with no climate at all.
 */
const BELTS: Record<Exclude<Biome, 'temperate'>, Belt> = {
  ice: { ground: snow, canopy: conifer, keeps: 0, closes: 0, dry: 0 },
  tundra: {
    ground: linearOf(0x78_6e_4d),
    canopy: conifer,
    keeps: 0,
    closes: 0,
    dry: 0,
  },
  taiga: {
    ground: linearOf(0x3d_54_2b),
    canopy: conifer,
    keeps: 1,
    closes: 0.3,
    dry: 0,
  },
  steppe: {
    ground: linearOf(0x8c_80_50),
    canopy: broadleaf,
    keeps: 0.3,
    closes: 0,
    dry: 0.5,
  },
  desert: {
    ground: linearOf(0xc8_9a_48),
    canopy: broadleaf,
    keeps: 0,
    closes: 0,
    dry: 1,
  },
  savanna: {
    ground: linearOf(0x7c_8c_38),
    canopy: [0.07, 0.12, 0.03],
    keeps: 0.8,
    closes: 0,
    dry: 0.15,
  },
  rainforest: {
    ground: linearOf(0x3f_7a_22),
    canopy: [0.04, 0.19, 0.03],
    keeps: 1,
    closes: 0.8,
    dry: 0,
  },
};

/**
 * The tree line and the snow line of the temperate belt, metres: the climate
 * the land's band heights were drawn for. A place's own lines reach the
 * shader as shares of these, so the bands keep the world's own scale of
 * height and move by as much as the climate's lines do.
 */
const TEMPERATE_LINES = { tree: 2400, snow: 3800 } as const;

/** Layers a belt table holds, each four floats a cell. */
export const BELT_LAYERS = 3;

/**
 * A world's belts on the climate's own grid, layer after layer, each a cell's
 * four floats in the grid's order — a texture array's layout as it stands:
 *
 * 0. the other belts' open ground, each by its share, and the temperate share;
 * 1. their canopies, each by its share, and the share of the expected forest
 *    the place keeps;
 * 2. the place's tree line and snow line over the temperate belt's, the cover
 *    its belts add, and how dry its upland is.
 */
export type BeltTable = Gridded & {
  readonly texels: Float32Array<ArrayBuffer>;
};

/** The belts of a world all temperate, at the temperate belt's own lines: the land as it draws with no climate. */
export const TEMPERATE: BeltTable = {
  rows: 1,
  columns: 1,
  texels: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0]),
};

/** `table`'s belts at the sea's level, the height being the bands' to read. */
export function bakeBelts(table: ReturnType<typeof buildClimate>): BeltTable {
  const { rows, columns } = table;
  const cells = rows * columns;
  const texels = new Float32Array(cells * 4 * BELT_LAYERS);
  for (let i = 0; i < rows; i += 1) {
    const lat = ((90 - ((i + 0.5) * 180) / rows) * Math.PI) / 180;
    for (let j = 0; j < columns; j += 1) {
      const lon = ((((j + 0.5) * 360) / columns) * Math.PI) / 180;
      const { biomes, treeLine, snowLine } = climateAt(
        table,
        latLonToUnit({ lat, lon }),
        0,
      );
      const ground = [0, 0, 0];
      const canopy = [0, 0, 0];
      let keeps = biomes.temperate;
      let closes = 0;
      let dry = 0;
      for (const biome of BIOMES) {
        if (biome === 'temperate') continue;
        const share = biomes[biome];
        const belt = BELTS[biome];
        for (const channel of [0, 1, 2] as const) {
          ground[channel] =
            (ground[channel] ?? 0) + share * belt.ground[channel];
          canopy[channel] =
            (canopy[channel] ?? 0) + share * belt.canopy[channel];
        }
        keeps += share * belt.keeps;
        closes += share * belt.closes;
        dry += share * belt.dry;
      }
      const cell = 4 * (i * columns + j);
      texels.set([...ground, biomes.temperate], cell);
      texels.set([...canopy, keeps], 4 * cells + cell);
      texels.set(
        [
          treeLine / TEMPERATE_LINES.tree,
          snowLine / TEMPERATE_LINES.snow,
          closes,
          dry,
        ],
        8 * cells + cell,
      );
    }
  }
  return { rows, columns, texels };
}
