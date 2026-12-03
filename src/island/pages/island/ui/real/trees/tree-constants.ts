import { f32, vecf, wgsl } from '@/gpu/shared/shader';

import { LAND_IRRADIANCE } from '../../../lib/lamps';
import { LAND_PALETTE } from '../../../lib/land-colour';
import { THINS_FROM } from '../../../model/tree-blocks';
import { TREE_MATERIALS } from '../../../model/tree-skeleton';

/** Blocks the layer holds at once, each with a slot in the table of offsets. */
export const BLOCK_SLOTS = 512;

/** Bark's colour, linear: the same brown the plain looks' trunks carry. */
const BARK_ALBEDO = [0.115, 0.085, 0.06] as const;

/**
 * What the trees' shaders read of the values TypeScript holds: the slots of
 * the table of blocks, where a tier's thinning starts, what the sun lays on
 * level ground, each material's index as `TREE_<MATERIAL>`, and the colours
 * the land draws a canopy in.
 */
export const TREE_CONSTANTS = wgsl(
  'island/pages/island/ui/real/trees/tree-constants',
  /* wgsl */ `
const TREE_BLOCK_SLOTS = ${String(BLOCK_SLOTS)};
const TREE_THINS_FROM = ${f32(THINS_FROM)};
const TREE_IRRADIANCE = ${f32(LAND_IRRADIANCE)};
${TREE_MATERIALS.map((material, index) => `const TREE_${material.toUpperCase()} = ${f32(index)};`).join('\n')}
const TREE_BARK_COLOUR = ${vecf(BARK_ALBEDO)};
const TREE_BROADLEAF_COLOUR = ${vecf(LAND_PALETTE.broadleaf)};
const TREE_CONIFER_COLOUR = ${vecf(LAND_PALETTE.conifer)};
`,
);
