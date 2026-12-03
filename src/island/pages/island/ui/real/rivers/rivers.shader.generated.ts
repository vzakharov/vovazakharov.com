// Generated from rivers.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIT, FRAME_BLOCK, RAY } from '@/island/shared/frame';

export const RIVERS = wgsl(
  'island/pages/island/ui/real/rivers/rivers',
  /* wgsl */ `
/// The narrowest a ribbon draws, pixels: a narrower river keeps this width
/// and covers its pixels by the share of it that is water.
const RIVER_LEAST_PIXELS = 1.5;

/// Metres from the eye a ribbon starts to show at, and shows whole from.
const RIVER_SHOWS_FROM = 250.0;
const RIVER_SHOWS_WHOLE = 600.0;

struct Rivers {
  /// The water's colour, linear.
  colour: vec4f,
  /// The eye from the planet's centre, metres: the float nearest each
  /// coordinate, and what that float leaves over.
  eyeHigh: vec4f,
  eyeLow: vec4f,
}

@group(1) @binding(0) var<uniform> rivers: Rivers;

struct RiverVertex {
  /// The station from the planet's centre, metres, split as the eye is.
  @location(0) high: vec3f,
  @location(1) low: vec3f,
  /// The unit way to this vertex's bank, and half the river's width, metres.
  @location(2) bank: vec4f,
  /// The height the water stands at, metres over the sea.
  @location(3) level: f32,
}

struct RiverVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) zenith: vec3f,
  @location(2) level: f32,
  /// The share of the ribbon's width that is water.
  @location(3) cover: f32,
}

@vertex
fn riverVertex(vertex: RiverVertex) -> RiverVarying {
  // The two differences are each small, so neither loses the metres a
  // planet's radius would cost a float.
  let middle =
    (vertex.high - rivers.eyeHigh.xyz) + (vertex.low - rivers.eyeLow.xyz);
  let least = 0.5 * RIVER_LEAST_PIXELS * length(middle) * pixelSpan();
  let half = max(vertex.bank.w, least);
  var out: RiverVarying;
  out.about = middle + vertex.bank.xyz * half;
  out.zenith = normalize(vertex.high);
  out.level = vertex.level;
  out.cover = vertex.bank.w / half;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  // The land far off is drawn coarser than its valleys are cut, and stands
  // over the water there: the ribbon is drawn a little nearer than it lies.
  out.clip.z *= 1.03;
  return out;
}

@fragment
fn riverFragment(in: RiverVarying) -> @location(0) vec4f {
  let zenith = normalize(in.zenith);
  let lit = matteInAir(rivers.colour.rgb, zenith, zenith, in.level);
  let shows = smoothstep(RIVER_SHOWS_FROM, RIVER_SHOWS_WHOLE, length(in.about));
  return vec4f(throughAir(lit, in.about), in.cover * shows);
}
`,
  AIR_LIT,
  FRAME_BLOCK,
  RAY,
);
