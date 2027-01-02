// The metro's trains. A carriage is drawn as two halves of one mesh, each an
// instance with all that changes of it: where it stands, how far its doors are
// open, whether it leads, what lights it. A point is shaded in the carriage's
// own frame, in metres: x ahead from its middle, y up from a platform's top, z
// to its right.

import package::cube::entities::theme::kit::lib::core::{Material, ROOM, Surf, glowing, matte};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::pages::cube::carriages::lib::train_parts::{BEAM_PART, DRIVER_PART, LAMP_PART, LEADING_PART, SIGN_PART, TRAILING_PART};
import package::cube::pages::cube::mesh::lib::lens_stage::uniforms;
import package::cube::pages::cube::mesh::lib::near_lights::matchlight;
import package::cube::widgets::outdoors::stage::lib::scene_output::Scene;
import package::gpu::shared::shader::hash::fbm;
import super::train_lit::{LAMP_GLARE, TrainOut, insideMirrored, into, isIndoors, lampGiven, lightIn, lightOut, outOf, partOf, stationLight};

@group(1) @binding(0) var lettered: texture_2d<f32>;
@group(1) @binding(1) var signSampler: sampler;

/// How low the rails are, which a carriage that sways leans about.
const RAIL_HIGH = -0.775;

/// A vertex of half a carriage, and the half it is of.
struct TrainIn {
  @location(0) at: vec3f,
  @location(1) normal: vec4f,
  /// What it is made of, whether it is indoors, and its part.
  @location(2) word: u32,
  /// Its paint, or its place on a sign.
  @location(3) paint: u32,
  /// Where the carriage's middle is, in the eye's frame, and how many metres
  /// behind it its lamps go.
  @location(4) middle: vec4f,
  /// The way the half goes from there, east and south, how far it leans to its
  /// right, and half of how wide its doorways are.
  @location(5) way: vec4f,
  /// How far its doors are open, left and right, 1 where it leads its train, -1
  /// where it is the last of it, and how worn it is.
  @location(6) state: vec4f,
  /// The light of its lamps, and its carriage's own word, below 0 in the half
  /// that is turned round.
  @location(7) glow: vec4f,
  /// Its lamps: how far apart they are, how high, how far off its middle in two
  /// rows, and how far ahead they go.
  @location(8) row: vec4f,
  /// What its headlamps throw.
  @location(9) beam: vec3f,
  /// The light of the lamps of the station it is at, if any.
  @location(10) station: vec3f,
  /// From where to where that station's platform is beside it.
  @location(11) platform: vec2f,
}

/// Where a point is on the screen, were there no end to how far one sees: what
/// is past the far plane, where a floor's rooms end, is squeezed in before it.
fn farSeen(position: vec3f) -> vec4f {
  let view = transpose(uniforms.viewProjection);
  var clip = vec4f(position, 1.0) * view;
  // How far under the far plane's depth, 0, one at no end of a distance is.
  let under = -dot(view[2].xyz, view[3].xyz) / dot(view[3].xyz, view[3].xyz);
  let edge = 0.2 * under;
  if (clip.z < edge * clip.w) {
    clip.z = (clip.z + under * clip.w) * edge / (edge + under);
  }
  return clip;
}

@vertex
fn trainVertex(in: TrainIn) -> TrainOut {
  var out: TrainOut;
  let part = partOf(in.word);
  var at = in.at;
  let isOpen = select(in.state.x, in.state.y, at.z > 0.0);
  if (part == LEADING_PART) {
    at.x += isOpen * in.way.w;
  } else if (part == TRAILING_PART) {
    at.x -= isOpen * in.way.w;
  }
  let over = at.y - RAIL_HIGH;
  let swayed = vec3f(at.x, at.y - at.z * in.way.z, at.z + over * in.way.z);
  out.at = at;
  out.position = in.middle.xyz + outOf(in.way, swayed) / ROOM.x;
  out.clip = farSeen(out.position);
  if (part == DRIVER_PART && in.state.z <= 0.0) {
    // The driver is in the cab that leads; of the other every corner is at one
    // point, which shows nothing.
    out.clip = vec4f(0.0, 0.0, -1.0, 1.0);
  }
  out.normal = in.normal.xyz;
  out.tex = vec2f(vec2u(in.paint, in.paint >> 16u) & vec2u(0xffffu)) / 65535.0;
  out.word = in.word;
  out.paint = in.paint;
  out.middle = in.middle;
  out.way = in.way;
  out.state = in.state;
  out.glow = in.glow;
  out.row = in.row;
  out.beam = in.beam;
  out.station = in.station;
  out.platform = in.platform;
  return out;
}

/// The point as the kit takes what it is made of: it has no room of its own.
fn trainSurf(in: TrainOut, normal: vec3f) -> Surf {
  var s: Surf;
  s.kind = in.word & 255u;
  s.p = in.at;
  s.normal = normal;
  if (abs(normal.y) > 0.5) {
    s.uv = in.at.xz;
  } else if (abs(normal.x) > abs(normal.z)) {
    s.uv = in.at.zy;
  } else {
    s.uv = in.at.xy;
  }
  s.seed = u32(abs(in.glow.w));
  let paint =
    vec3f(
      vec3u(in.paint >> 16u, in.paint >> 8u, in.paint) & vec3u(255u),
    ) / 255.0;
  s.paint = pow(paint, vec3f(2.2));
  let to = into(in.way, in.position - uniforms.eye.xyz) * ROOM.x;
  s.far = length(to);
  s.view = to / max(s.far, 1e-6);
  s.pixel = in.clip.xy;
  s.screen = in.clip.xy / uniforms.clock.zw;
  s.time = uniforms.clock.x;
  s.hour = u32(uniforms.clock.y);
  s.power = 1.0;
  return s;
}

/// Dirt a train picks up: along its foot, and in streaks down it.
fn grimed(in: TrainOut, s: Surf, m: Material) -> Material {
  let worn = 0.25 + 0.75 * in.state.w;
  if (isIndoors(in.word)) {
    let trodden = fbm(s.uv * 2.1 + vec2f(f32(s.seed & 63u)), 407u, 4);
    return
      Material(
        m.albedo * (1.0 - 0.5 * worn * smoothstep(0.45, 0.8, trodden)),
        m.emission,
        m.gloss * (1.0 - 0.5 * worn),
        m.relief,
      );
  }
  let streaked = fbm(s.uv * vec2f(7.0, 0.7) + f32(s.seed & 63u), 405u, 4);
  let foot = 1.0 - smoothstep(-0.4, 0.5, s.p.y);
  let share =
    worn * clamp(0.9 * foot + 1.3 * smoothstep(0.45, 0.85, streaked), 0.0, 1.0);
  return
    Material(
      mix(m.albedo, vec3f(0.035, 0.03, 0.025), 0.75 * share),
      m.emission,
      m.gloss * (1.0 - 0.7 * share),
      m.relief,
    );
}

/// What of a train shines by itself.
fn shiningOf(in: TrainOut, s: Surf, drawn: vec3f) -> Material {
  switch partOf(in.word) {
    case LAMP_PART: {
      let nth = i32(floor(s.p.x / in.row.x));
      let given = lampGiven(in, s, nth, select(0u, 1u, s.p.z > 0.0));
      return glowing(vec3f(0.25), in.glow.rgb * (LAMP_GLARE * given));
    }
    case BEAM_PART: {
      if (in.state.z > 0.0) {
        return glowing(vec3f(0.2), in.beam * 40.0);
      }
      return
        glowing(
          vec3f(0.06),
          vec3f(5.0, 0.14, 0.06) * select(0.0, 1.0, in.state.z < 0.0),
        );
    }
    default: {
      let paper = pow(drawn, vec3f(2.2));
      return glowing(paper * 0.5, paper * 0.9);
    }
  }
}

@fragment
fn trainFragment(in: TrainOut) -> Scene {
  let drawn = textureSample(lettered, signSampler, in.tex).rgb;
  let s = trainSurf(in, normalize(in.normal));
  let part = partOf(in.word);
  let shines = part == LAMP_PART || part == BEAM_PART || part == SIGN_PART;
  var m = stuff(s);
  if (shines) {
    m = shiningOf(in, s, drawn);
  } else {
    m = grimed(in, s, m);
  }
  let normal = normalize(s.normal + m.relief);
  let facing = normalize(outOf(in.way, normal));
  var light = m.emission + m.albedo * matchlight(in.position, facing);
  var mirror = vec4f(0.0);
  if (isIndoors(in.word)) {
    light += lightIn(in, s, m);
  } else {
    light += lightOut(in, s, m);
    let along = pow(1.0 - max(dot(normal, -s.view), 0.0), 5.0);
    let strength = select(0.0, m.gloss * (0.06 + 0.7 * along), m.gloss > 0.4);
    mirror = vec4f(light * 0.5, strength);
  }
  return
    Scene(
      vec4f(light, s.far),
      mirror,
      vec4f(normalize(outOf(in.way, s.normal)), 0.2 * (1.0 - m.gloss)),
    );
}

/// A pane, laid over what shows through it: dust, and what it mirrors. In `a`
/// the share of what is behind it that it hides.
@fragment
fn paneFragment(in: TrainOut) -> @location(0) vec4f {
  let face = normalize(in.normal);
  let s0 = trainSurf(in, face);
  let isBehind = dot(face, s0.view) > 0.0;
  let s = trainSurf(in, select(face, -face, isBehind));
  let along = pow(1.0 - max(dot(s.normal, -s.view), 0.0), 5.0);
  let share = 0.07 + 0.9 * along;
  let smeared = fbm(s.uv * vec2f(3.0, 1.4) + f32(s.seed & 63u), 409u, 4);
  let worn = 0.3 + 0.7 * in.state.w;
  let dust = worn * (0.03 + 0.22 * smoothstep(0.4, 0.9, smeared));
  let m = matte(vec3f(0.3, 0.28, 0.25));
  if (isBehind) {
    let lit = lightIn(in, s, m);
    let shown = insideMirrored(in, s, s.normal) * share;
    return vec4f(lit * dust + shown, clamp(0.5 * dust + share * 0.8, 0.0, 1.0));
  }
  let station = stationLight(in, s, s.normal, 0.93);
  let lit = lightOut(in, s, m);
  let shown = station.rgb * (station.w * (0.2 + share) + 0.25 * share);
  return vec4f(lit * dust + shown, clamp(0.5 * dust + share * 0.8, 0.0, 1.0));
}
