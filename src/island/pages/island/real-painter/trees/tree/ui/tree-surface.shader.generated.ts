// Generated from tree-surface.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH, wgsl } from '@/gpu/shared/shader';

import { TREE_CONSTANTS } from './tree-constants';

export const TREE_SURFACE = wgsl(
  'island/pages/island/real-painter/trees/tree/ui/tree-surface',
  /* wgsl */ `
struct TreeSurface {
  albedo: vec3f,
  /// The share of the point that is leaf or bark: 1 on bark, and over a card
  /// 1 on a leaf falling to 0 between leaves.
  cover: f32,
}

/// What multiplies a kind's leaf colour for one tree: cool to warm green by
/// \`tint\`, darker to lighter by \`shade\`, both 0…1.
fn treeTint(tint: f32, shade: f32) -> vec3f {
  return
    (0.78 + 0.44 * shade) * vec3f(
      0.82 + 0.4 * tint,
      0.95 + 0.1 * tint,
      1.12 - 0.36 * tint,
    );
}

/// The surface of \`material\` at \`uv\` of its card or tube; \`own\` is the
/// card's own number and \`tint\` the tree's (\`treeTint\`).
fn treeSurface(material: f32, uv: vec2f, own: f32, tint: vec3f) -> TreeSurface {
  var surface: TreeSurface;
  if (material == TREE_BARK) {
    // Furrows down the trunk, and lichen's grey over the brown between them.
    let furrow = valueNoise(vec2f(uv.x * 14.0, uv.y * 90.0), 0x62u);
    let lichen = valueNoise(vec2f(uv.x * 3.0, uv.y * 11.0), 0x63u);
    let brown = TREE_BARK_COLOUR * (0.45 + 0.75 * furrow);
    surface.albedo =
      mix(brown, vec3f(dot(brown, vec3f(0.6))), 0.35 + 0.4 * lichen);
    surface.cover = 1.0;
    return surface;
  }
  if (material == TREE_LEAVES) {
    // Leaves scattered over the card, one to a cell and each its own green,
    // lighter along its middle; none at the card's rim. Every card lays its
    // leaves along a way of its own, twice as long as they are wide.
    let way = vec2f(cos(own * 6.2832), sin(own * 6.2832));
    let turned = vec2f(dot(uv - 0.5, way), dot(uv - 0.5, vec2f(-way.y, way.x)));
    let leaf =
      worley(turned * vec2f(11.0, 22.0) + own * vec2f(37.0, 91.0), 0x51u);
    surface.albedo =
      TREE_BROADLEAF_COLOUR
        * tint
        * (0.62 + 0.5 * leaf.y)
        * (1.25 - 0.9 * leaf.x);
    let ragged = valueNoise(uv * 5.0 + own * 17.0, 0x52u);
    surface.cover =
      (1.0 - smoothstep(0.3, 0.44, leaf.x)) * (1.0 - smoothstep(
        0.3,
        0.5,
        length(uv - 0.5) + 0.16 * ragged,
      ));
    return surface;
  }
  if (material == TREE_FROND) {
    // Leaflets raked back from the midrib, which runs along v = 0.
    let leaflet = abs(fract(uv.x * 30.0 - uv.y * 2.2) - 0.5);
    surface.albedo =
      TREE_BROADLEAF_COLOUR * tint * vec3f(1.3, 1.12, 0.8) * (0.8 + 0.4 * uv.y);
    surface.cover =
      max(
        (1.0 - smoothstep(0.28, 0.4, leaflet)) * (1.0 - smoothstep(
          0.86,
          1.0,
          uv.y,
        )),
        1.0 - smoothstep(0.03, 0.06, uv.y),
      );
    return surface;
  }
  // A bough of needles: the twig along v = 0.5, and needles raked forward
  // from it on both sides, shorter toward the tip and ragged in length.
  let across = abs(2.0 * uv.y - 1.0);
  let tuft =
    valueNoise(uv * vec2f(26.0, 15.0) + own * vec2f(57.0, 13.0), 0x77u);
  let needle = abs(fract(uv.x * 46.0 - across * 4.0 + own * 7.0) - 0.5);
  let reach = (1.0 - 0.45 * uv.x) * (0.75 + 0.25 * tuft);
  let needles =
    (1.0 - smoothstep(0.3, 0.44, needle)) * (1.0 - smoothstep(
      0.8 * reach,
      reach,
      across,
    ));
  // Needles lie over one another near the twig, which they hide.
  let twig = 1.0 - smoothstep(0.35 * reach, 0.55 * reach, across);
  surface.albedo =
    TREE_CONIFER_COLOUR * tint * (0.6 + 0.3 * tuft + 0.5 * across);
  surface.cover = max(needles, twig) * (1.0 - smoothstep(0.94, 1.0, uv.x));
  return surface;
}
`,
  HASH,
  TREE_CONSTANTS,
);
