import { f32, wgsl } from '@/gpu/shared/shader';

/**
 * Heights over the sea, metres: the lowest base and the highest top the
 * weather gives any low or deep cloud, and the ice cloud's sheet.
 */
const HEIGHTS = { floor: 600, roof: 11_000, cirrus: 10_000 } as const;

/** Where the clouds lie, for the shaders that draw them and those that keep under them. */
export const DECK_HEIGHTS = wgsl(
  'island/pages/island/real-painter/deck/ui/deck-heights',
  /* wgsl */ `
const CIRRUS_HEIGHT = ${f32(HEIGHTS.cirrus)};
/// The deck's floor and roof: the lowest base, the highest top.
const DECK_FLOOR = ${f32(HEIGHTS.floor)};
const DECK_ROOF = ${f32(HEIGHTS.roof)};
`,
);
