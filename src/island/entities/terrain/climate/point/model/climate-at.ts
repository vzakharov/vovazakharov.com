/**
 * A place's climate from its world's table and its own height: the part of
 * climate that is a function of the point alone, cheap enough per vertex and
 * arithmetic only past the table's four reads, which a shader makes as one
 * bilinear texture fetch.
 */
import { ramp } from '@/scene/shared/lib/ease';

import { unitToLatLon, type Vec3 } from '@/island/shared/globe';

import { fractionalCell, LAPSE, sampleCells } from '../../circulation';
import { CLIMATE_CHANNELS, type ClimateTable } from '../../solve';
import { type BiomeWeights, biomeWeights } from './biomes';

/** Millimetres of water a year the warmth evaporates, per °C of its positive mean. */
const EVAPORATION_MM = 60;
/** Snow lies on into summer where the warmest month is below this, °C. */
const SNOW_LINE_WARMTH = 1;
/** Trees stop where the warmest month falls below this, °C. */
const TREE_LINE_WARMTH = 10;
/** How far dry air lifts the snow line, metres: little snow falls to lie. */
const DRY_SNOW_LIFT = 800;

/** A place's climate. */
export type Climate = {
  /** The year's mean air, °C. */
  temperature: number;
  /** Half the year's swing about it, °C. */
  yearSwing: number;
  /** Rain and snow, millimetres a year. */
  rain: number;
  /** Heights above the sea, metres, where snow lies all summer and where trees stop. */
  snowLine: number;
  treeLine: number;
  biomes: BiomeWeights;
};

/**
 * The year's mean of `max(0, T)` for a temperature swinging sinusoidally by
 * `swing` about `mean`: the warmth that evaporates water and grows things.
 */
function positiveMean(mean: number, swing: number): number {
  if (swing <= 0 || mean >= swing) return Math.max(0, mean);
  if (mean <= -swing) return 0;
  const x = mean / swing;
  return (
    (mean * (Math.PI / 2 + Math.asin(x)) + swing * Math.sqrt(1 - x * x)) /
    Math.PI
  );
}

/**
 * The climate of a place over direction `p` (any length but zero) standing
 * `height` metres above the sea (the sea's surface when negative), on the
 * world `table` holds.
 */
export function climateAt(
  table: ClimateTable,
  p: Vec3,
  height: number,
): Climate {
  const { lat, lon } = unitToLatLon(p);
  const [r, c] = fractionalCell(
    table,
    (lat * 180) / Math.PI,
    (lon * 180) / Math.PI,
  );
  const read = (channel: number) =>
    sampleCells(table, table.values, CLIMATE_CHANNELS.length, channel, r, c);
  const june = read(0);
  const december = read(1);
  const rainJune = Math.max(0, read(2));
  const rainDecember = Math.max(0, read(3));
  const cooled = LAPSE * Math.max(0, height);
  const warm = Math.max(june, december);
  const cold = Math.min(june, december);
  const temperature = 0.5 * (june + december) - cooled;
  const swing = 0.5 * (warm - cold);
  const rain = 0.5 * (rainJune + rainDecember);
  const wetter = Math.max(rainJune, rainDecember);
  const aridity =
    rain / Math.max(1, EVAPORATION_MM * positiveMean(temperature, swing));
  return {
    temperature,
    yearSwing: swing,
    rain,
    snowLine: Math.max(
      0,
      (warm - SNOW_LINE_WARMTH) / LAPSE +
        DRY_SNOW_LIFT * ramp(aridity, 0.5, 0.1),
    ),
    treeLine: Math.max(0, (warm - TREE_LINE_WARMTH) / LAPSE),
    biomes: biomeWeights({
      warmest: warm - cooled,
      coldest: cold - cooled,
      aridity,
      dryShare: wetter > 0 ? Math.min(rainJune, rainDecember) / wetter : 1,
    }),
  };
}
