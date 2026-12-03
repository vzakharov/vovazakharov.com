// Generated from flat-sea.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIT, FRAME_BLOCK, RAY } from '@/island/shared/frame';

import { LAND_CONSTANTS } from './land-constants';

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
  /// The sea's colour, linear.
  colour: vec4f,
  /// The eye's distance from the planet's centre, metres, and how far its
  /// square stands over the sea sphere's radius squared.
  eye: vec4f,
}

@group(1) @binding(0) var<uniform> flatSea: FlatSea;

struct FlatSeaLit {
  @location(0) colour: vec4f,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn flatSeaFragment(@builtin(position) at: vec4f) -> FlatSeaLit {
  let ray = rayThrough(at.xy);
  let ahead = length(ray);
  let way = ray / ahead;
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
  let lit = matteInAir(flatSea.colour.rgb, normal, normal, 0.0);
  out.colour = vec4f(throughAir(lit, way * reach), 1.0);
  let cell = WIDEST_CELL * reach * pixelSpan();
  let sag = cell * cell / (8.0 * PLANET_RADIUS);
  // A stand-in tile draws behind itself by a share of its depth, and the sea
  // stands behind that too: a low shore seen aslant lies nearer the sea along
  // the ray than that share.
  out.depth = FRAME_NEAR * ahead / ((reach + sag) * (1.0 + STAND_IN_PUSH));
  return out;
}
`,
  AIR_LIT,
  FRAME_BLOCK,
  RAY,
  LAND_CONSTANTS,
);
