// Generated from tree-shade.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK } from '@/island/shared/frame';

import { TREE_CONSTANTS } from './tree-constants';
import { TREE_PLACE } from './tree-place.shader.generated';

export const TREE_SHADE = wgsl(
  'island/pages/island/real-painter/trees/ui/tree-shade',
  /* wgsl */ `
struct ShadeVarying {
  @builtin(position) clip: vec4f,
  /// Across the patch of shade: its middle at the origin, its rim a unit off.
  @location(0) at: vec2f,
  /// The share of the ground's light the patch takes at its middle.
  @location(1) @interpolate(flat) dark: f32,
}

/// Metres a patch lies over the ground it darkens, the ground under a tree
/// being read off coarser than the land is drawn.
const LIFT = 0.3;

/// How far past a crown's own rim its patch reaches, the shade thinning to
/// nothing over the stretch.
const SPREAD = 1.3;

/// The unit vector \`packed\` holds, as \`octahedral\` packed it.
fn groundNormal(packed: vec2f) -> vec3f {
  let top = 1.0 - abs(packed.x) - abs(packed.y);
  let fold = max(-top, 0.0);
  return
    normalize(
      vec3f(
        packed.x - select(fold, -fold, packed.x < 0.0),
        packed.y - select(fold, -fold, packed.y < 0.0),
        top,
      ),
    );
}

/// Two patches an instance, six vertices each: the crown's shadow, then the
/// dark at the foot.
@vertex
fn shadeVertex(
  @builtin(vertex_index) index: u32,
  instance: TreeInstance,
) -> ShadeVarying {
  let placed = placeTree(instance);
  let ground = groundNormal(instance.slot.zw);
  let crown = TREE_CROWNS[u32(instance.slot.y)];
  let tall = length(instance.up.xyz) * placed.shown;
  let wide = crown.y * tall * instance.up.w;
  let high = dot(frame.sun.xyz, ground);
  // Down the sun along the ground; any way along it under a sun overhead.
  let toward =
    normalize(frame.sun.xyz - ground * high + normalize(placed.across) * 1e-3);
  let beside = cross(ground, toward);
  let corner = index % 6u;
  let at =
    vec2f(
      select(-1.0, 1.0, corner == 1u || corner == 2u || corner == 4u),
      select(-1.0, 1.0, corner == 2u || corner == 4u || corner == 5u),
    ) * SPREAD;
  var out: ShadeVarying;
  out.at = at;
  var about = placed.foot + ground * LIFT;
  if (index < 6u) {
    // A low sun throws the shadow no further than three times its height.
    let thrown = min(sqrt(max(1.0 - high * high, 0.0)) / max(high, 0.05), 3.0);
    let long = length(vec2f(wide, crown.z * tall * thrown));
    about +=
      toward * (at.x * long - crown.x * tall * thrown) + beside * at.y * wide;
    out.dark = 0.42 * smoothstep(0.05, 0.25, high);
  } else {
    about += (toward * at.x + beside * at.y) * wide * 1.15;
    out.dark = 0.3;
  }
  out.clip = frame.viewProjection * vec4f(about, 1.0);
  // Nearer by a hundredth of its distance, so rough ground does not bury it.
  out.clip.z *= 1.01;
  return out;
}

/// Black over the ground, as opaque as the shade is deep.
@fragment
fn shadeFragment(in: ShadeVarying) -> @location(0) vec4f {
  return
    vec4f(0.0, 0.0, 0.0, in.dark * (1.0 - smoothstep(0.4, 1.0, length(in.at))));
}
`,
  FRAME_BLOCK,
  TREE_CONSTANTS,
  TREE_PLACE,
);
