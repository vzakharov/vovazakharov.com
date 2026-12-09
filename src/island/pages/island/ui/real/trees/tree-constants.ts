import { f32, vecf, wgsl } from '@/gpu/shared/shader';

import { LAND_PALETTE } from '../../../lib/land-colour';
import { coniferShare, stature, TREELINE } from '../../../model/forest-cover';
import { THINS_FROM, TREE_SHAPES } from '../../../model/tree-blocks';
import { tierReach } from '../../../model/tree-placing';
import { TREE_MATERIALS, treeSkeleton } from '../../../model/tree-skeleton';

/** Blocks the layer holds at once, each with a slot in the table of offsets. */
export const BLOCK_SLOTS = 512;

/** Bark's colour, linear: the same brown the plain looks' trunks carry. */
const BARK_ALBEDO = [0.115, 0.085, 0.06] as const;

/** Every shape's skeleton, in `TREE_SHAPES`' order. */
export const SHAPE_SKELETONS = TREE_SHAPES.map(({ form, variant }) =>
  treeSkeleton(form, variant),
);

/** Heights the forest's make-up is read at for the shaders, and the metres between them. */
const GROWTH_STOPS = 17;
const GROWTH_STEP = (TREELINE * 1.25) / (GROWTH_STOPS - 1);

/**
 * What the trees' shaders read of the values TypeScript holds: the slots of
 * the table of blocks, the nearest tier's reach and where a tree of a tier is
 * gone (`treeGoneAt`, which the canopy's crowns share), what the sun
 * lays on level ground, each material's index as `TREE_<MATERIAL>`, the
 * colours the land draws a canopy in, each shape's crown as the height of its
 * middle, its half-width and its half-height in the tree's unit space, and by
 * height above the sea the share of conifers and how tall a tree grows
 * (`coniferShare`, `stature`).
 */
export const TREE_CONSTANTS = wgsl(
  'island/pages/island/ui/real/trees/tree-constants',
  /* wgsl */ `
const TREE_BLOCK_SLOTS = ${String(BLOCK_SLOTS)};
const TREE_THINS_FROM = ${f32(THINS_FROM)};
const TREE_NEAREST_REACH = ${f32(tierReach(0))};
/// Metres from the eye at which a tree of a tier reaching \`reach\` is gone,
/// \`share\` being its own draw over the band the tier thins over. The canopy
/// stands its crowns past the same distance, so the two hand over without a gap.
fn treeGoneAt(reach: f32, share: f32) -> f32 {
  return reach * (TREE_THINS_FROM + (1.0 - TREE_THINS_FROM) * share);
}
${TREE_MATERIALS.map((material, index) => `const TREE_${material.toUpperCase()} = ${f32(index)};`).join('\n')}
const TREE_BARK_COLOUR = ${vecf(BARK_ALBEDO)};
const TREE_BROADLEAF_COLOUR = ${vecf(LAND_PALETTE.broadleaf)};
const TREE_CONIFER_COLOUR = ${vecf(LAND_PALETTE.conifer)};
const TREE_CROWNS = array<vec3f, ${String(SHAPE_SKELETONS.length)}>(
${SHAPE_SKELETONS.map(({ crown: { middle, radii } }) => `  ${vecf([middle[1], radii[0], radii[1]])},`).join('\n')}
);
const TREE_GROWTH_STOPS = ${String(GROWTH_STOPS)};
const TREE_GROWTH_STEP = ${f32(GROWTH_STEP)};
const TREE_GROWTH = array<vec2f, TREE_GROWTH_STOPS>(
${Array.from({ length: GROWTH_STOPS }, (_, stop) => `  ${vecf([coniferShare(stop * GROWTH_STEP), stature(stop * GROWTH_STEP)])},`).join('\n')}
);
`,
);
