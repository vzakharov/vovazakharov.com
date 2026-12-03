// The rivers: each a ribbon of water at its water's height, out to the shores
// where the carved banks climb out of it, so the land's own depth draws the
// shoreline. Lit as the sea is lit, the river's ripples running down its flow
// in place of the wind's waves.

import package::island::shared::frame::air_lit::{throughAir};
import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::ray::{pixelSpan};
import package::nature::shared::seaface::sea_lobes::Waves;
import package::nature::shared::seaface::sea_numbers::UNSEEN_SPREAD;
import super::super::sea::sea_water::{waterLight, WATER_BRIGHTEST};

/// The narrowest a ribbon draws, pixels: a narrower river keeps this width
/// and covers its pixels by the share of it that is water.
const RIVER_LEAST_PIXELS = 1.5;
/// Metres from the eye past which the land is drawn coarser than its valleys
/// are cut, and the ribbon is drawn nearer than it lies to stand over it, and
/// where it is drawn nearest.
const RIVER_COARSE_FROM = 1500.0;
const RIVER_COARSE_WHOLE = 5000.0;
/// What a river's bed of silt and stones returns of the light that reaches it.
const RIVER_BED = vec3f(0.24, 0.21, 0.15);
/// How fast the ripples ride down the river, metres a second.
const RIVER_FLOWS = 0.8;
/// The water's height over the sea, metres, from which a mouth hands over to
/// the sea, and by which it has.
const RIVER_MOUTH_WHOLE = 0.6;
const RIVER_MOUTH_GONE = 0.05;

struct Rivers {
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
  /// The unit way across the river, and how far along it the vertex lies,
  /// metres.
  @location(2) bank: vec4f,
  /// The height the water stands at, metres over the sea.
  @location(3) level: f32,
  /// How deep the water is over the bed, metres.
  @location(4) column: f32,
  /// How far down its reach the station lies, metres.
  @location(5) down: f32,
}

struct RiverVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) zenith: vec3f,
  @location(2) across: vec3f,
  @location(3) level: f32,
  @location(4) column: f32,
  /// Metres down the reach and across the river, the ripples' plan.
  @location(5) plan: vec2f,
  /// The share of the ribbon's width that is water.
  @location(6) cover: f32,
}

@vertex
fn riverVertex(vertex: RiverVertex) -> RiverVarying {
  // The two differences are each small, so neither loses the metres a
  // planet's radius would cost a float.
  let middle =
    (vertex.high - rivers.eyeHigh.xyz) + (vertex.low - rivers.eyeLow.xyz);
  let reach = abs(vertex.bank.w);
  let least = 0.5 * RIVER_LEAST_PIXELS * length(middle) * pixelSpan();
  let half = max(reach, least);
  var out: RiverVarying;
  out.about = middle + vertex.bank.xyz * sign(vertex.bank.w) * half;
  out.zenith = normalize(vertex.high);
  out.across = vertex.bank.xyz;
  out.level = vertex.level;
  out.column = vertex.column;
  out.plan = vec2f(vertex.down, vertex.bank.w);
  out.cover = select(reach / half, 1.0, vertex.bank.w == 0.0);
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  // The land far off is drawn coarser than its valleys are cut, and stands
  // over the water there: the ribbon is drawn a little nearer than it lies.
  let far = smoothstep(RIVER_COARSE_FROM, RIVER_COARSE_WHOLE, length(middle));
  out.clip.z *= 1.0 + 0.03 * far;
  return out;
}

/// One train of ripples `span` metres long, its crests turned `turn`
/// radians off square to the flow, `steep` its height over its length,
/// `phase` where it starts, added to `waves` at `plan` — metres down the river
/// and across it — in a pixel `pixel` metres wide: as slope where the pixel
/// shows it, and as spread where it is too fine to.
fn ripple(
  waves: ptr<function, Waves>,
  plan: vec2f,
  pixel: f32,
  span: f32,
  turn: f32,
  steep: f32,
  phase: f32,
) {
  let wavenumber = 6.2831853 / span;
  let k = wavenumber * vec2f(cos(turn), sin(turn));
  let ridden = plan - vec2f(RIVER_FLOWS * frame.clock.x, 0.0);
  let height = steep * span / 6.2831853;
  let swing = height * cos(dot(k, ridden) + phase);
  let shown = smoothstep(2.0, 6.0, span / pixel);
  // The lobes' x lies across the river, their z up it.
  let slope = swing * vec2f(k.y, -k.x);
  (*waves).slope += shown * slope;
  let unseen = (1.0 - shown) * 0.5 * height * height;
  (*waves).spread += unseen * vec3f(k.y * k.y, k.x * k.x, -k.x * k.y);
}

@fragment
fn riverFragment(in: RiverVarying) -> @location(0) vec4f {
  let normal = normalize(in.zenith);
  let beside = normalize(in.across - normal * dot(normal, in.across));
  let before = cross(normal, beside);
  let lobes = mat3x3f(beside, normal, before);
  let pixel = max(sqrt(length(dpdx(in.about)) * length(dpdy(in.about))), 1e-3);
  var waves: Waves;
  waves.spread = vec3f(UNSEEN_SPREAD, UNSEEN_SPREAD, 0.0);
  ripple(&waves, in.plan, pixel, 4.7, 0.25, 0.12, 0.0);
  ripple(&waves, in.plan, pixel, 2.3, -0.4, 0.13, 1.9);
  ripple(&waves, in.plan, pixel, 1.1, 0.7, 0.14, 4.1);
  ripple(&waves, in.plan, pixel, 0.45, -0.9, 0.15, 2.7);
  let lit =
    waterLight(in.about, normal, lobes, waves, max(in.column, 0.0), RIVER_BED);
  let water = clamp(lit.water, vec3f(0.0), vec3f(WATER_BRIGHTEST));
  let mouth = smoothstep(RIVER_MOUTH_GONE, RIVER_MOUTH_WHOLE, in.level);
  return vec4f(throughAir(water, in.about), in.cover * mouth);
}
