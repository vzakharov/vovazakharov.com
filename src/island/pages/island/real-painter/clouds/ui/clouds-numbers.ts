import { f32, wgsl } from '@/gpu/shared/shader';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Vec3 } from '@/island/shared/globe';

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
 * The farthest the baked shape volume's r, g and b stand from their middle
 * together, at any texel of any level the bake fills: the bound on how far a
 * read of it bends anything. `clouds-numbers.test.ts` re-bakes the volume to
 * hold it to the bake.
 */
export const SHAPE_SPREAD = 0.4116;

/**
 * Metres each sampling of the noise repeats over, along each of the planet's
 * axes: the cloud bodies, a wider swell sampled from the same volume at a
 * span no whole number of bodies fits, so neither repeat shows, the detail
 * that frays them, and the wide noise that bends them all.
 */
export const PERIODS = {
  body: 14_000,
  swell: 41_000,
  fine: 1700,
  kind: 1_100_000,
  crossed: 41_000,
} as const;

/** The order of `PERIODS` in the block's anchors. */
export const ANCHORED = ['body', 'swell', 'fine', 'kind', 'crossed'] as const;

/** Radians the crossed swell's frame is turned: about the x axis, then the y. */
const CROSS_ANGLES = [(35 * Math.PI) / 180, (25 * Math.PI) / 180] as const;

/**
 * The turn into the crossed swell's frame, its rows the frame's axes along
 * the planet's: the ice cloud reads the swell twice, once along the planet's
 * axes and once along these, and two lattices turned off each other's axes
 * sum to a pattern with no repeat, so it lays no rows.
 */
export const CROSS_TURN = ((): readonly [Vec3, Vec3, Vec3] => {
  const [a, b] = CROSS_ANGLES;
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return [
    [cb, sb * sa, sb * ca],
    [0, ca, -sa],
    [-sb, cb * sa, cb * ca],
  ];
})();

/**
 * The wind over the deck, metres a second along the planet's own axes: its
 * speed is what carries the deck east about the pole, slower than the
 * weather turns, so clouds form and fade at the weather's edges as they go,
 * and its direction lines the heaps up in streets.
 */
export const WIND = [5.2, 0.8, 2.6] as const;

/**
 * Heights over the sea, metres: the lowest base and the highest top the
 * weather gives any low or deep cloud, and the ice cloud's sheet.
 */
const DECK = { floor: 600, roof: 11_000, cirrus: 10_000 } as const;

/**
 * The deck's numbers as `clouds-deck.wgsl` holds them: the salts, the
 * periods in the order of the block's anchors, and the deck's heights.
 */
export const CLOUDS_NUMBERS = wgsl(
  'island/pages/island/real-painter/clouds/ui/clouds-numbers',
  /* wgsl */ `
const CLOUDS_SHAPE_SALT = ${String(Math.floor(SALTS.shape))}u;
const CLOUDS_DETAIL_SALT = ${String(Math.floor(SALTS.detail))}u;
const CLOUDS_JITTER_SALT = ${String(Math.floor(SALTS.jitter))}u;
const CLOUDS_PERIODS = array<f32, ${String(ANCHORED.length)}>(${ANCHORED.map((name) => f32(PERIODS[name])).join(', ')});
${ANCHORED.map((name, index) => `const CLOUDS_${name.toUpperCase()} = ${String(index)};`).join('\n')}
const CLOUDS_ANCHORS = ${String(ANCHORED.length)};
/// The turn into the crossed swell's frame: \`CLOUDS_CROSS_TURN * v\`.
const CLOUDS_CROSS_TURN = mat3x3f(${[0, 1, 2].flatMap((column) => CROSS_TURN.map((row) => f32(row[column] ?? 0))).join(', ')});
const SHAPE_TEXELS = ${f32(NOISE_SIZES.shape)};
const DETAIL_TEXELS = ${f32(NOISE_SIZES.detail)};
/// The farthest any read of the shape volume's r, g and b stands from 0.5.
const SHAPE_SPREAD = ${f32(SHAPE_SPREAD)};
const CIRRUS_HEIGHT = ${f32(DECK.cirrus)};
/// The wind over the deck, metres a second along the planet's axes.
const CLOUDS_WIND = vec3f(${WIND.map((speed) => f32(speed)).join(', ')});
/// The deck's floor and roof: the lowest base, the highest top.
const DECK_FLOOR = ${f32(DECK.floor)};
const DECK_ROOF = ${f32(DECK.roof)};
`,
);
