// Generated from flat-sea.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { COVER, FRAME_BLOCK, LAMPS } from '@/island/shared/frame';

export const FLAT_SEA = wgsl(
  'island/pages/island/ui/real/flat-sea',
  /* wgsl */ `
/// The widest a land tile's cell draws, pixels. The land is flat triangles
/// under a round planet, each sagging below the sphere by its width squared
/// over eight radii — two kilometres for a whole face's cell — and the sea
/// keeps its depth that far behind itself, so the land wins where it sags:
/// centimetres at a walker's horizon, under two pixels of ray from orbit.
const WIDEST_CELL = 48.0;

struct FlatSea {
  /// The sea's colour, linear, and in w what the sun lays on the level sea.
  colour: vec4f,
  /// The eye's distance from the planet's centre, metres, and how far its
  /// square stands over the sea sphere's radius squared.
  eye: vec4f,
}

@group(1) @binding(0) var<uniform> flatSea: FlatSea;

struct FlatSeaVarying {
  @builtin(position) clip: vec4f,
  /// The way the pixel looks, one metre ahead of the eye.
  @location(0) ray: vec3f,
}

struct FlatSeaLit {
  @location(0) colour: vec4f,
  @builtin(frag_depth) depth: f32,
}

@vertex
fn flatSeaVertex(@builtin(vertex_index) index: u32) -> FlatSeaVarying {
  var out: FlatSeaVarying;
  out.clip = coverClip(index);
  out.ray =
    frame.forward.xyz
      + out.clip.x * frame.right.xyz
      + out.clip.y * frame.upward.xyz;
  return out;
}

@fragment
fn flatSeaFragment(in: FlatSeaVarying) -> FlatSeaLit {
  let ahead = length(in.ray);
  let way = in.ray / ahead;
  // The near root of the ray against the sphere, in the form that keeps its
  // precision when the eye is two metres over a planet.
  let along = flatSea.eye.x * dot(way, frame.zenith.xyz);
  let inside = along * along - flatSea.eye.y;
  if (along >= 0.0 || inside < 0.0) {
    discard;
  }
  let reach = flatSea.eye.y / (sqrt(inside) - along);
  let normal = normalize(frame.zenith.xyz * flatSea.eye.x + way * reach);
  var out: FlatSeaLit;
  out.colour =
    vec4f(matteUnderLamps(flatSea.colour.rgb, normal, flatSea.colour.w), 1.0);
  let cell =
    WIDEST_CELL * reach * 2.0 * length(frame.upward.xyz) * frame.viewport.w;
  let sag = cell * cell / (8.0 * PLANET_RADIUS);
  out.depth = FRAME_NEAR * ahead / (reach + sag);
  return out;
}
`,
  COVER,
  FRAME_BLOCK,
  LAMPS,
);
