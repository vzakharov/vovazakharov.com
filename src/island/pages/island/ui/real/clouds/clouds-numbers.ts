import { f32, wgsl } from '@/gpu/shared/shader';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

const hash = pathHash('0');

/** What the cloud noise's lattices are salted with, the shape's and the detail's. */
const SALTS = rollWith(
  roll.struct({
    shape: roll.uniform(0, 2 ** 31),
    detail: roll.uniform(0, 2 ** 31),
    jitter: roll.uniform(0, 2 ** 31),
  }),
  (path) => hash(`island/real/clouds/${path}`),
);

/**
 * The noise volumes the deck is carved from, texels a side: the shape's and
 * the detail's. Each tiles, and each mip level is baked with only the
 * lattices it can hold, so a far cloud reads a smoother noise, not an aliased
 * one.
 */
export const NOISE_SIZES = { shape: 64, detail: 32 } as const;

/**
 * Metres each sampling of the noise repeats over, along each of the planet's
 * axes: the cloud bodies, a wider swell sampled from the same volume at a
 * span no whole number of bodies fits, so neither repeat shows, the detail
 * that frays them, and the weather that says where which kind stands.
 */
export const PERIODS = {
  body: 14_000,
  swell: 41_000,
  fine: 1_700,
  weather: 2_600_000,
  kind: 1_100_000,
} as const;

/** The order of `PERIODS` in the block's anchors. */
export const ANCHORED = ['body', 'swell', 'fine', 'weather', 'kind'] as const;

/**
 * The wind that carries the deck, metres a second along the planet's own
 * axes: a slow drift under a weather that stands still, so clouds form and
 * fade at its edges as they go.
 */
export const WIND = [5.2, 0.8, 2.6] as const;

/** Heights over the sea, metres: each kind's floor and roof, and the ice cloud's sheet. */
export const DECK = {
  stratus: { base: 800, top: 1_700 },
  cumulus: { base: 1_500, low: 2_800, high: 6_000 },
  cirrus: 9_000,
} as const;

/**
 * The deck's numbers as `clouds-deck.wgsl` holds them: the salts, the
 * periods in the order of the block's anchors, and the kinds' heights.
 */
export const CLOUDS_NUMBERS = wgsl(
  'island/pages/island/ui/real/clouds/clouds-numbers',
  /* wgsl */ `
const CLOUDS_SHAPE_SALT = ${String(Math.floor(SALTS.shape))}u;
const CLOUDS_DETAIL_SALT = ${String(Math.floor(SALTS.detail))}u;
const CLOUDS_JITTER_SALT = ${String(Math.floor(SALTS.jitter))}u;
const CLOUDS_PERIODS = array<f32, ${String(ANCHORED.length)}>(${ANCHORED.map((name) => f32(PERIODS[name])).join(', ')});
${ANCHORED.map((name, index) => `const CLOUDS_${name.toUpperCase()} = ${String(index)};`).join('\n')}
const CLOUDS_ANCHORS = ${String(ANCHORED.length)};
const SHAPE_TEXELS = ${f32(NOISE_SIZES.shape)};
const DETAIL_TEXELS = ${f32(NOISE_SIZES.detail)};
const STRATUS_BASE = ${f32(DECK.stratus.base)};
const STRATUS_TOP = ${f32(DECK.stratus.top)};
const CUMULUS_BASE = ${f32(DECK.cumulus.base)};
const CUMULUS_LOW = ${f32(DECK.cumulus.low)};
const CUMULUS_HIGH = ${f32(DECK.cumulus.high)};
const CIRRUS_HEIGHT = ${f32(DECK.cirrus)};
/// The deck's floor and roof: the lowest kind's base, the highest one's top.
const DECK_FLOOR = ${f32(Math.min(DECK.stratus.base, DECK.cumulus.base))};
const DECK_ROOF = ${f32(Math.max(DECK.stratus.top, DECK.cumulus.high))};
`,
);
