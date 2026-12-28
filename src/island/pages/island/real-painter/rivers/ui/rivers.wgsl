// The rivers: each a ribbon of water at its water's height, out to the shores
// where the carved banks climb out of it, so the land's own depth draws the
// shoreline. Lit as the sea is lit, the river's ripples running down its flow
// in place of the wind's waves. The lakes: level sheets of water at their
// shores' height, lit the same way, calm.

import package::island::shared::frame::air_lit::{throughAir};
import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::ray::{pixelSpan};
import package::gpu::shared::shader::hash::{cellHash, unitOf, valueNoise};
import package::nature::shared::seaface::sea_lobes::Waves;
import package::nature::shared::seaface::sea_numbers::UNSEEN_SPREAD;
import package::nature::shared::swell::swell_numbers::{SEA_GRAVITY, RADIANS_A_TURN};
import package::island::pages::island::real_painter::sea::ui::sea_water::{waterLight, WATER_BRIGHTEST};
import package::island::pages::island::real_painter::clouds::ui::clouds_numbers::DECK_FLOOR;
import package::island::pages::island::real_painter::land::ui::land_constants::{STAND_IN_PUSH};

/// The narrowest a ribbon draws, pixels: a narrower river keeps this width
/// and covers its pixels by the share of it that is water.
const RIVER_LEAST_PIXELS = 1.5;
/// Metres from the eye past which the land is drawn coarser than its valleys
/// are cut, and the channel is drawn nearer than it lies to stand over it,
/// and where it is drawn nearest.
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
/// How deep the water is, metres, where it stops thinning toward its shore.
const RIVER_THIN = 0.3;
/// How much nearer than it lies water is drawn for each metre of its depth,
/// as a share of its distance, up to how deep: where a river's ribbon lies
/// over itself, as a course winding within its own flood does, the deeper
/// water is drawn rather than whichever was drawn first, so no shallow shore
/// lies pale across the deep.
const RIVER_DEEPER = 1e-5;
const RIVER_DEEPER_UP_TO = 2.0;
/// Metres under the cloud deck's floor that a far channel drawn nearer than
/// it lies still rises to at most, so from orbit no river stands over a cloud;
/// where coarse land stands higher than that, the river under it hides.
const RIVER_UNDER_DECK = 50.0;

struct Rivers {
  /// The eye from the planet's centre, metres: the float nearest each
  /// coordinate, and what that float leaves over.
  eyeHigh: vec4f,
  eyeLow: vec4f,
  /// How many tiles of `standInPlanes` stand in for finer ground, and how
  /// many after them are finer tiles drawn over part of one.
  standIns: vec4u,
}

@group(1) @binding(0) var<uniform> rivers: Rivers;
/// Each tile's four side planes, as `standInCover` lays them out.
@group(1) @binding(1) var<storage, read> standInPlanes: array<vec4f>;

/// Whether tile `tile` of `standInPlanes` holds the point `about` metres from
/// the eye.
fn standInHolds(tile: u32, about: vec3f) -> bool {
  for (var side = 0u; side < 4u; side++) {
    let plane = standInPlanes[4u * tile + side];
    if (dot(plane.xyz, about) + plane.w < 0.0) {
      return false;
    }
  }
  return true;
}

/// Whether the land at `about` is a stand-in's, drawn behind where it lies.
fn overStandIn(about: vec3f) -> bool {
  let standIns = rivers.standIns.x;
  var held = false;
  for (var tile = 0u; tile < standIns && !held; tile++) {
    held = standInHolds(tile, about);
  }
  for (
    var tile = standIns;
    tile < standIns + rivers.standIns.y && held;
    tile++
  ) {
    held = !standInHolds(tile, about);
  }
  return held;
}

/// What the depth of water at `about` is scaled by: over a stand-in the water
/// is pushed back as its land is, so the land's banks hide the water's edge
/// there as a fine tile's do.
fn standInBehind(about: vec3f) -> f32 {
  return select(1.0, 1.0 / (1.0 + STAND_IN_PUSH), overStandIn(about));
}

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
  /// How deep the station's middle is, metres, and the share of the
  /// ribbon's reach its channel's half-width takes.
  @location(6) station: vec2f,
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
  @location(7) station: vec2f,
  /// How far from the middle to the reach's edge, 0 to 1.
  @location(8) outward: f32,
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
  out.station = vertex.station;
  out.plan = vec2f(vertex.down, vertex.bank.w);
  out.cover = select(reach / half, 1.0, vertex.bank.w == 0.0);
  out.outward = select(1.0, 0.0, vertex.bank.w == 0.0);
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  return out;
}

struct RiverOut {
  @location(0) color: vec4f,
  @builtin(frag_depth) depth: f32,
}

/// A ripple's own pace across the water, as a share of a free water wave's
/// as long as its span.
const RIPPLE_PACE = 0.6;
/// Periods of its wave each roll of a ripple's lattice lasts.
const RIPPLE_ROLL = 3.5;
/// How far a ripple's lattice is bent, in spans, and over how many spans the
/// bend turns: so its crests never line up with one another, which far off
/// would rule the water with lines.
const RIPPLE_WARP = 0.3;
const RIPPLE_WARP_WAVE = 4.0;

/// Keep the gradient in sync with the cubic interpolation in valueNoise.
fn rippleSlope(at: vec2f, salt: u32) -> vec2f {
  let cell = vec2i(floor(at));
  let f = fract(at);
  let t = f * f * (3.0 - 2.0 * f);
  let a = unitOf(cellHash(cell, salt));
  let b = unitOf(cellHash(cell + vec2i(1, 0), salt));
  let c = unitOf(cellHash(cell + vec2i(0, 1), salt));
  let d = unitOf(cellHash(cell + vec2i(1, 1), salt));
  return
    6.0 * f * (1.0 - f) * vec2f(mix(b - a, d - c, t.y), mix(c - a, d - b, t.x));
}

/// One octave of ripples: value noise on a lattice `span` metres across and
/// `crest` spans along its crests, bent so the crests wander, turned `turn`
/// radians off the flow,
/// ridden down it at `speed` times the river's pace and running across the
/// water along the lattice's x at a share of a water wave's own pace, `steep`
/// its height over its span, `salt` its roll — added to `waves` at `plan`,
/// metres down the river and across it, in a pixel `pixel` metres wide: as
/// slope where the pixel shows it, and as spread where it is too fine to, so
/// no octave aliases into rings. Each octave runs its own way at its own
/// pace, so they cross one another rather than slide as one sheet; the
/// lattice is hashed and turns into a new roll every few periods, so the
/// pattern never comes round again.
fn ripple(
  waves: ptr<function, Waves>,
  plan: vec2f,
  pixel: f32,
  span: f32,
  turn: f32,
  speed: f32,
  steep: f32,
  crest: f32,
  salt: u32,
) {
  let shown = smoothstep(4.0, 10.0, span / pixel);
  let height = steep * span;
  if (shown > 0.0) {
    let turned = mat2x2f(cos(turn), sin(turn), -sin(turn), cos(turn));
    let ridden = plan - vec2f(speed * RIVER_FLOWS * frame.clock.x, 0.0);
    let period = sqrt(RADIANS_A_TURN * span / SEA_GRAVITY);
    let run = RIPPLE_PACE * span / period * frame.clock.x;
    let cell = span * vec2f(1.0, crest);
    let moving = turned * ridden - vec2f(run, 0.0);
    let slow = moving / (RIPPLE_WARP_WAVE * span);
    let bend =
      vec2f(valueNoise(slow, salt + 31u), valueNoise(slow, salt + 37u));
    let at = (moving + RIPPLE_WARP * span * (2.0 * bend - 1.0)) / cell;
    // Rolls in turn, the next blended in as the last goes; the blend keeps
    // the slopes' spread whole halfway.
    let age = frame.clock.x / (RIPPLE_ROLL * period);
    let roll = u32(floor(age));
    let into = smoothstep(0.0, 1.0, fract(age));
    let lattice =
      (rippleSlope(at, salt + 977u * roll) * (1.0 - into) + rippleSlope(
        at,
        salt + 977u * (roll + 1u),
      ) * into) / sqrt((1.0 - into) * (1.0 - into) + into * into);
    // The lattice's gradient back in the plan, metres over metres.
    let grad = height * transpose(turned) * (lattice / cell);
    // The lobes' x lies across the river, their z up it.
    (*waves).slope += shown * vec2f(grad.y, -grad.x);
  }
  let unseen = (1.0 - shown) * 0.5 * height * height / (span * span);
  (*waves).spread += unseen * vec3f(1.0, 1.0, 0.0);
}

@fragment
fn riverFragment(in: RiverVarying) -> RiverOut {
  let normal = normalize(in.zenith);
  let beside = normalize(in.across - normal * dot(normal, in.across));
  let before = cross(normal, beside);
  let lobes = mat3x3f(beside, normal, before);
  let pixel = max(sqrt(length(dpdx(in.about)) * length(dpdy(in.about))), 1e-3);
  var waves: Waves;
  waves.spread = vec3f(UNSEEN_SPREAD, UNSEEN_SPREAD, 0.0);
  // Broad undulations of the current survive after the fine ripples fade.
  ripple(&waves, in.plan, pixel, 13.7, -0.46, 0.8, 0.058, 2.2, 70u);
  ripple(&waves, in.plan, pixel, 5.3, 0.35, 1.0, 0.1, 3.0, 71u);
  ripple(&waves, in.plan, pixel, 2.2, -0.9, 0.9, 0.11, 3.0, 72u);
  ripple(&waves, in.plan, pixel, 0.93, 1.5, 1.1, 0.12, 2.0, 73u);
  ripple(&waves, in.plan, pixel, 0.41, -2.2, 0.95, 0.12, 2.0, 74u);
  // Far off, the land is too coarse to draw the channel within the ribbon's
  // reach, so the ribbon keeps to the channel itself and holds the channel's
  // water deep, its shallows narrower than a pixel there.
  let away = length(in.about);
  let far = smoothstep(RIVER_COARSE_FROM, RIVER_COARSE_WHOLE, away);
  let blur = max(fwidth(in.outward), 1e-4);
  let inner = max(in.outward - blur, 0.0);
  let outer = min(in.outward + blur, 1.0);
  let channel =
    clamp((in.station.y - inner) / max(outer - inner, 1e-4), 0.0, 1.0);
  let column = mix(in.column, in.station.x, far);
  var bed = RIVER_BED;
  if (column < 8.0) {
    let bars = valueNoise(in.plan * vec2f(0.043, 0.18), 91u);
    let gravel = valueNoise(in.plan * 1.4, 97u);
    bed *=
      mix(0.48, 1.22, bars) + (gravel - 0.5)
        * 0.38
        * (1.0 - smoothstep(0.08, 0.35, pixel));
  }
  let lit = waterLight(in.about, normal, lobes, waves, max(column, 0.0), bed);
  let water = clamp(lit.water, vec3f(0.0), vec3f(WATER_BRIGHTEST));
  let mouth = smoothstep(RIVER_MOUTH_GONE, RIVER_MOUTH_WHOLE, in.level);
  // The water thins onto its banks rather than ending in a line.
  let shore = smoothstep(0.0, RIVER_THIN, column) * mix(1.0, channel, far);
  var out: RiverOut;
  out.color = vec4f(throughAir(water, in.about), in.cover * mouth * shore);
  // The land far off is drawn coarser than its channels are cut, and stands
  // over their water: the channel is drawn a little nearer than it lies,
  // depth growing toward the eye. The shelf beyond it keeps its own depth,
  // so the land hides it wherever the ground stands over it, as near the eye.
  // The lift runs toward the eye and rises by its share along the zenith, so
  // the room under the deck allows a longer lift the more slant the view.
  let room = max(DECK_FLOOR - RIVER_UNDER_DECK - in.level, 0.0);
  let upward = max(dot(-in.about / away, normal), 1e-3);
  let lift = min(0.03 * away, room / upward) * far * channel;
  let deeper = RIVER_DEEPER * clamp(column, 0.0, RIVER_DEEPER_UP_TO);
  let behind = standInBehind(in.about);
  out.depth =
    min(in.clip.z * (away / max(away - lift, 1.0) + deeper) * behind, 1.0);
  return out;
}

struct LakeVertex {
  /// The vertex from the planet's centre, metres, split as the eye is.
  @location(0) high: vec3f,
  @location(1) low: vec3f,
  /// The height the water stands at, metres over the sea.
  @location(2) level: f32,
  /// How deep the water is over the ground, metres.
  @location(3) column: f32,
  /// How much of the water shows, 0 to 1.
  @location(4) shows: f32,
}

struct LakeVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) zenith: vec3f,
  @location(2) column: f32,
  @location(3) shows: f32,
}

@vertex
fn lakeVertex(vertex: LakeVertex) -> LakeVarying {
  var out: LakeVarying;
  out.about =
    (vertex.high - rivers.eyeHigh.xyz) + (vertex.low - rivers.eyeLow.xyz);
  out.zenith = normalize(vertex.high);
  out.column = vertex.column;
  out.shows = vertex.shows;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  return out;
}

@fragment
fn lakeFragment(in: LakeVarying) -> RiverOut {
  let normal = normalize(in.zenith);
  let pole =
    select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(normal.z) > 0.9);
  let beside = normalize(cross(pole, normal));
  let lobes = mat3x3f(beside, normal, cross(normal, beside));
  // Calm water: its ripples too fine to draw, held as their spread alone.
  var waves: Waves;
  waves.spread = vec3f(UNSEEN_SPREAD + 0.02, UNSEEN_SPREAD + 0.02, 0.0);
  let lit =
    waterLight(in.about, normal, lobes, waves, max(in.column, 0.0), RIVER_BED);
  let water = clamp(lit.water, vec3f(0.0), vec3f(WATER_BRIGHTEST));
  let shore = smoothstep(0.0, RIVER_THIN, in.column);
  var out: RiverOut;
  out.color = vec4f(throughAir(water, in.about), in.shows * shore);
  out.depth = min(in.clip.z * standInBehind(in.about), 1.0);
  return out;
}
