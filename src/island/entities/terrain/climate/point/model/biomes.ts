import { clamp01, ramp } from '@/scene/shared/lib/ease';

/** What grows or lies on land, from the poles toward the equator. */
export const BIOMES = [
  'ice',
  'tundra',
  'taiga',
  'temperate',
  'steppe',
  'desert',
  'savanna',
  'rainforest',
] as const;

export type Biome = (typeof BIOMES)[number];

/** Each biome's share of a place, 0 to 1, summing to 1. */
export type BiomeWeights = Record<Biome, number>;

/** What a place's biome is read from. */
export type Seasons = {
  /** The warmest and coldest month's mean air, °C. */
  warmest: number;
  coldest: number;
  /** The year's rain over what the warmth could evaporate, as UNEP's aridity index. */
  aridity: number;
  /** The drier season's rain over the wetter's, 0 to 1. */
  dryShare: number;
};

/**
 * Each biome's share at a place with `seasons`, every border a ramp so a
 * renderer blends rather than draws lines. Ice where no month thaws; tundra
 * where no month reaches 10 °C, which no tree outgrows; past those, warmth
 * (tropical where the coldest month stays above 18 °C, boreal where it falls
 * below −10 °C) crossed with moisture (arid under an aridity of 0.08–0.25,
 * humid over 0.45–0.8): desert wherever it is arid, rainforest where tropical
 * humid air rains in both seasons and savanna where one is dry, temperate
 * forest and steppe, taiga in the north's humid and half its semi-arid cold.
 */
export function biomeWeights({
  warmest,
  coldest,
  aridity,
  dryShare,
}: Seasons): BiomeWeights {
  const ice = ramp(warmest, 2, -2);
  const tundra = (1 - ice) * ramp(warmest, 12, 8);
  const grows = 1 - ice - tundra;
  const arid = ramp(aridity, 0.25, 0.08);
  const humid = ramp(aridity, 0.45, 0.8);
  const semi = clamp01(1 - arid - humid);
  const tropical = ramp(coldest, 12, 18);
  const boreal = (1 - tropical) * ramp(coldest, -2, -10);
  const temperate = 1 - tropical - boreal;
  const everWet = ramp(dryShare, 0.15, 0.45);
  return {
    ice,
    tundra,
    taiga: grows * boreal * (humid + 0.5 * semi),
    temperate: grows * temperate * humid,
    steppe: grows * semi * (temperate + 0.5 * boreal),
    desert: grows * arid,
    savanna: grows * tropical * (semi + humid * (1 - everWet)),
    rainforest: grows * tropical * humid * everWet,
  };
}
