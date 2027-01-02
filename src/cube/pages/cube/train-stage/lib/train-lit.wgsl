// What lights a point of a train: its own lamps within, and its station's, the
// tunnel's bulbs and fires without. The point is told in two frames: its
// carriage's own, in metres, x ahead from its middle, y up from a platform's
// top, z to its right; and the eye's, in rooms.

import package::cube::entities::theme::kit::lib::core::{Material, ROOM, Surf};
import package::cube::entities::theme::kit::lib::faltering::faltering;
import package::cube::pages::cube::carriages::lib::train_parts::COACH_HALF;
import package::cube::pages::cube::mesh::lib::lens_stage::uniforms;
import package::cube::pages::cube::mesh::lib::near_lights::{bulblight, firelight};
import package::gpu::shared::shader::hash::{hashOf, unitOf};

/// A point of a train as its vertices hand it on.
struct TrainOut {
  @builtin(position) clip: vec4f,
  /// Where it is in its carriage, and in the eye's frame.
  @location(0) at: vec3f,
  @location(1) position: vec3f,
  @location(2) normal: vec3f,
  @location(3) tex: vec2f,
  @location(4) @interpolate(flat) word: u32,
  @location(5) @interpolate(flat) paint: u32,
  @location(6) @interpolate(flat) middle: vec4f,
  @location(7) @interpolate(flat) way: vec4f,
  @location(8) @interpolate(flat) state: vec4f,
  @location(9) @interpolate(flat) glow: vec4f,
  @location(10) @interpolate(flat) row: vec4f,
  @location(11) @interpolate(flat) beam: vec3f,
  @location(12) @interpolate(flat) station: vec3f,
  @location(13) @interpolate(flat) platform: vec2f,
}

fn partOf(word: u32) -> u32 {
  return word >> 9u;
}

fn isIndoors(word: u32) -> bool {
  return extractBits(word, 8u, 1u) == 1u;
}

/// `to`, in a carriage's own frame, as it is in the eye's.
fn outOf(way: vec4f, to: vec3f) -> vec3f {
  return vec3f(way.x * to.x - way.y * to.z, to.y, way.y * to.x + way.x * to.z);
}

/// `to`, in the eye's frame, as it is in a carriage's own.
fn into(way: vec4f, to: vec3f) -> vec3f {
  return vec3f(way.x * to.x + way.y * to.z, to.y, way.x * to.z - way.y * to.x);
}

/// How much brighter a lamp is to look at than what it lights.
const LAMP_GLARE = 6.0;

/// How much of its light the `nth` lamp along the carriage gives, one behind
/// its middle below 0: on a worn one some are out and some falter.
fn lampGiven(in: TrainOut, s: Surf, nth: i32, row: u32) -> f32 {
  // Counted alike in both halves of a carriage, which are turned about.
  let isTurned = in.glow.w < 0.0;
  let lamp = u32(select(nth, -1 - nth, isTurned) + 64);
  let word = hashOf(s.seed * 128u + lamp, select(row, 1u - row, isTurned));
  let worn = in.state.w * in.state.w;
  let fate = unitOf(word);
  if (fate < 0.14 * worn) {
    return 0.0;
  }
  if (fate > 1.0 - 0.3 * worn) {
    return 1.0 - 0.8 * faltering(s.time, s.hour, word, 0.35);
  }
  return 1.0;
}

/// What the carriage's own lamps give a point of it: what it scatters, what it
/// throws back as a highlight, and what hangs in the air.
fn lampsIn(in: TrainOut, s: Surf, normal: vec3f, gloss: f32) -> vec3f {
  let pitch = in.row.x;
  let by = i32(floor(s.p.x / pitch));
  let about = i32(ceil(2.2 / pitch));
  let power = mix(8.0, 500.0, gloss * gloss);
  let isPaired = in.row.z > 0.0;
  var sum = vec3f(0.0);
  for (var nth = by - about; nth <= by + about; nth++) {
    let x = (f32(nth) + 0.5) * pitch;
    if (x > in.row.w || x < -in.middle.w) {
      continue;
    }
    for (var row = 0; row < select(1, 2, isPaired); row++) {
      let level = lampGiven(in, s, nth, u32(row));
      let z = select(in.row.z, -in.row.z, row == 0);
      let to = vec3f(x, in.row.y - 0.02, z) - s.p;
      let d2 = dot(to, to) + 0.01;
      let l = to / sqrt(d2);
      let span = max(1.0 - dot(to.xz, to.xz) / 9.0, 0.0);
      let falls = level * span * (0.3 + 0.7 * max(l.y, 0.0)) / (0.35 + d2);
      let facing = max(dot(normal, l), 0.0);
      let half = normalize(l - s.view);
      let glint =
        pow(max(dot(normal, half), 0.0), power) * (power + 8.0) / 25.0;
      sum += vec3f(facing * falls, facing * glint * falls, level * span * span);
    }
  }
  // As much light a metre of carriage whatever its lamps are.
  return sum * pitch / select(1.0, 2.0, isPaired);
}

/// How dim it is where the carriage's floor, sides and ceiling meet.
fn cornersIn(s: Surf, normal: vec3f) -> f32 {
  let low = select(1.0, smoothstep(-0.1, 0.5, s.p.y), abs(normal.y) < 0.7);
  let side =
    select(1.0, smoothstep(-0.1, 0.5, COACH_HALF - abs(s.p.z)), normal.y > 0.7);
  return 0.5 + 0.5 * low * side;
}

/// How much of the light its carriage's lamps give is left in its cab, past
/// the partition.
const CAB_DIM = 0.12;

fn lightIn(in: TrainOut, s: Surf, m: Material) -> vec3f {
  let normal = normalize(s.normal + m.relief);
  let lamps = lampsIn(in, s, normal, m.gloss);
  let along = pow(1.0 - max(dot(normal, -s.view), 0.0), 5.0);
  let mirror = m.gloss * (0.04 + 0.96 * along);
  let cab = smoothstep(in.row.w + 0.2, in.row.w + 0.35, s.p.x);
  let behind = smoothstep(in.middle.w + 0.2, in.middle.w + 0.35, -s.p.x);
  let share = mix(1.0, CAB_DIM, max(cab, behind));
  let scattered = 0.02 + 1.5 * lamps.x + 0.06 * lamps.z;
  return
    in.glow.rgb
      * (share * cornersIn(s, normal))
      * (m.albedo * scattered + 1.5 * lamps.y * mirror);
}

/// A station's lamps along its ceiling, as they light a carriage's outside.
fn stationLight(in: TrainOut, s: Surf, normal: vec3f, gloss: f32) -> vec4f {
  let by =
    smoothstep(
      in.platform.x - 2.0,
      in.platform.x + 1.0,
      s.p.x,
    ) * (1.0 - smoothstep(in.platform.y - 1.0, in.platform.y + 2.0, s.p.x));
  if (by <= 0.0 || in.platform.x >= in.platform.y) {
    return vec4f(0.0);
  }
  let pitch = 0.5 * ROOM.x;
  let at = vec3f(in.position.xz, in.position.y).xzy * ROOM.x;
  let cell = floor(at.xz / pitch);
  let facing = normalize(outOf(in.way, normal));
  let sight = normalize(in.position - uniforms.eye.xyz);
  let power = mix(8.0, 500.0, gloss * gloss);
  var sum = vec2f(0.0);
  for (var i = -1; i <= 1; i++) {
    for (var j = -1; j <= 1; j++) {
      let lamp = (cell + vec2f(f32(i), f32(j)) + 0.5) * pitch;
      let to = vec3f(lamp.x, ROOM.y - 0.05, lamp.y) - at;
      let d2 = dot(to, to);
      let l = to / sqrt(d2);
      let falls = (0.3 + 0.7 * max(l.y, 0.0)) / (1.0 + 0.35 * d2);
      let lit = max(dot(facing, l), 0.0) * falls;
      let half = normalize(l - sight);
      sum +=
        lit * vec2f(
          1.0,
          pow(max(dot(facing, half), 0.0), power) * (power + 8.0) / 25.0,
        );
    }
  }
  // Under the platform's edge little of it is left.
  let low = smoothstep(-0.9, 0.3, s.p.y);
  return vec4f(in.station * (by * low * (sum.x + 0.05)), by * low * sum.y);
}

fn lightOut(in: TrainOut, s: Surf, m: Material) -> vec3f {
  let normal = normalize(s.normal + m.relief);
  let facing = normalize(outOf(in.way, normal));
  let along = pow(1.0 - max(dot(normal, -s.view), 0.0), 5.0);
  let mirror = m.gloss * (0.04 + 0.96 * along);
  let station = stationLight(in, s, normal, m.gloss);
  let light =
    vec3f(0.004)
      + station.rgb
      + bulblight(in.position, facing)
      + firelight(in.position, facing);
  return m.albedo * light + station.rgb * (station.w * mirror * 4.0);
}

/// What a pane shows of the carriage's own inside to who is in it: its lamps,
/// and the glow of its walls.
fn insideMirrored(in: TrainOut, s: Surf, normal: vec3f) -> vec3f {
  let ray = reflect(s.view, normal);
  // To the far side of the carriage, or to its ceiling.
  let side = (COACH_HALF + abs(s.p.z)) / max(abs(ray.z), 1e-3);
  let top = select(1e3, (in.row.y - s.p.y) / max(ray.y, 1e-3), ray.y > 0.0);
  let hit = s.p + ray * min(side, top);
  let pitch = in.row.x;
  let off = abs(abs(hit.z) - in.row.z);
  let along = abs(fract(hit.x / pitch) - 0.5) * pitch;
  let lamp =
    select(
      0.0,
      exp(-90.0 * off * off - 30.0 * max(along - 0.1, 0.0)),
      top < side,
    );
  let within = select(0.0, 1.0, hit.x < in.row.w && hit.x > -in.middle.w);
  let wall = 0.1 * smoothstep(-0.3, 1.2, hit.y);
  return in.glow.rgb * within * (LAMP_GLARE * 0.6 * lamp + wall);
}
