// The scene pass every floor shares. The vertex stage places a vertex and
// hands the rest on, and the fragment stages make the `Surf` a theme reads and
// ask the theme — in a restroom, the restroom's own module — for the point's
// material and its light: a room's face from what it is made of, a board's
// from the texture drawn on it. They write scene light, how far off the point
// is, and the mirror the light left, which the frame fills before the lens.

import package::cube::pages::cube::mesh::lib::lens_stage::{BULBS, uniforms};
import package::cube::pages::cube::mesh::lib::vertex::Varying;
import package::cube::entities::theme::kit::lib::core::{CEILING, FLOOR, GLASS, HELD, Material, OWNED, ROOM, SLANT_LONG, Surf, WALL, alongSlant, cutCorner, givenThrough, inRestroom, isByTrack, isCutAt, isGiven, isSlanted, matte, mirroring, wallOf, wayOut, wayToward};
import package::cube::entities::theme::kit::lib::restroom::{restroomLight, restroomMaterial};
import package::cube::entities::theme::kit::lib::stuff::ownedMark;
import package::gpu::shared::shader::hash::hashOf;

@group(1) @binding(0) var board: texture_2d<f32>;
@group(1) @binding(1) var boardSampler: sampler;

/// How far short of its square's edge a slanted wall's face is taken for the
/// next square's, in metres.
const FACE_SHORT = 0.2;

/// The square of the floor `at` is in, metres in its room's frame: rooms east
/// and south of the room's own.
fn squareOf(s: Surf, at: vec2f) -> vec2i {
  let off = at - 0.5 * ROOM.xz;
  let inset = 0.5 * ROOM.x - max(abs(off.x), abs(off.y));
  if (s.around == 0u || inset > FACE_SHORT) {
    return vec2i(0);
  }
  for (var side = 0u; side < 4u; side++) {
    let way = wayOut(side);
    if (!isGiven(s, way) || givenThrough(s, way) != (side ^ 2u)) {
      continue;
    }
    let corner = cutCorner(s, way);
    let facing = wayToward(corner);
    let past = dot(off, vec2f(way)) - 0.5 * ROOM.x;
    if (isSlanted(s) && dot(s.normal.xz, vec2f(facing)) > 1.2) {
      // A slanted wall's face ends a little short of the square's edge or past
      // it, and still is where the most of the wall is; in line with one of the
      // room's own, the two part at that edge.
      let isInLine = isCutAt(s, vec2i(0), corner ^ 2u);
      if (past > select(-FACE_SHORT, 0.0, isInLine)) {
        return way;
      }
    } else if (past > 0.0 && dot(off, vec2f(facing + way)) > 0.0) {
      return way;
    }
  }
  return vec2i(0);
}

/// The word of the expanse the point is on, `wide` being where on its floor it
/// is, in metres. `FLOOR_SALT`, the floor's own rolled word, keeps two floors of
/// one finish from wearing the same stains. Parallel walls share their `uv`, so
/// each line of them has a word of its own, and another on its far face: under
/// one word they would all show the same stain.
fn expanseOf(s: Surf, wide: vec2f) -> u32 {
  switch s.kind {
    // 8 and 9 are past the eight numbers `wallOf` gives.
    case FLOOR, OWNED: {
      return hashOf(FLOOR_SALT, 8u);
    }
    case CEILING: {
      return hashOf(FLOOR_SALT, 9u);
    }
    case WALL: {
      let wall = wallOf(s);
      let isEven = (wall & 1u) == 0u;
      let side = hashOf(FLOOR_SALT, wall);
      if (wall < 4u) {
        return hashOf(side, select(s.cell.y, s.cell.x, isEven));
      }
      // A slanted wall joins the middles of two sides, so along a line of them
      // east plus south, or east less south, is a whole number of rooms and a
      // half.
      let across = select(wide.x - wide.y, wide.x + wide.y, isEven);
      let line = i32(round(across / ROOM.x - 0.5));
      return hashOf(side, bitcast<u32>(line));
    }
    default: {
      return s.seed;
    }
  }
}

fn surfOf(in: Varying) -> Surf {
  var s: Surf;
  s.kind = in.kind;
  s.normal = normalize(in.normal);
  s.walls = in.walls;
  s.around = in.around;
  let at = in.local * ROOM.x;
  s.square = squareOf(s, at.xz);
  s.p = at - vec3f(f32(s.square.x), 0.0, f32(s.square.y)) * ROOM.x;
  s.cell = (vec2u(in.cell, in.cell >> 8u) + vec2u(s.square)) & vec2u(63u);
  let wide = vec2f(s.cell) * ROOM.xz + s.p.xz;
  if (abs(s.normal.y) > 0.5) {
    s.uv = wide;
  } else if (isSlanted(s)) {
    s.uv = vec2f(alongSlant(wide, wallOf(s)) - 0.5 * SLANT_LONG, s.p.y);
  } else if (abs(s.normal.x) > abs(s.normal.z)) {
    s.uv = vec2f(wide.y, s.p.y);
  } else {
    s.uv = vec2f(wide.x, s.p.y);
  }
  s.seed = in.seed;
  s.expanse = expanseOf(s, wide);
  s.flags = in.flags;
  let paint =
    vec3f(
      vec3u(in.paint >> 16u, in.paint >> 8u, in.paint) & vec3u(255u),
    ) / 255.0;
  s.paint = pow(paint, vec3f(2.2));
  let to = in.position - uniforms.eye.xyz;
  s.far = length(to) * ROOM.x;
  s.view = normalize(to);
  s.pixel = in.clip.xy;
  s.screen = in.clip.xy / uniforms.clock.zw;
  s.time = uniforms.clock.x;
  s.hour = u32(uniforms.clock.y);
  s.haunted = all(vec2f(s.cell) == uniforms.lamps.xy);
  s.power = select(1.0, uniforms.lamps.z, s.haunted);
  return s;
}

fn materialOf(s: Surf) -> Material {
  if (inRestroom(s)) {
    return restroomMaterial(s);
  }
  return themeMaterial(s);
}

fn lightOf(s: Surf, m: Material) -> vec3f {
  if (inRestroom(s)) {
    return restroomLight(s, m);
  }
  return themeLight(s, m);
}

/// What a burning body's fire adds to a point of `albedo`. Nothing shades it,
/// so past a wall it still reaches what faces it, and it dies out a little
/// over a room away.
fn firelight(in: Varying, normal: vec3f, albedo: vec3f) -> vec3f {
  let to = (uniforms.fire.xyz - in.position) * ROOM.x;
  let d2 = dot(to, to);
  let span = max(1.0 - d2 / (1.7 * ROOM.x * ROOM.x), 0.0);
  let facing = max(dot(normal, to) / sqrt(d2 + 1e-6), 0.0);
  return
    albedo
      * vec3f(2.6, 1.02, 0.2)
      * (uniforms.fire.w * facing * span * span / (0.6 + 0.35 * d2));
}

/// A match's light on something white a metre off, facing it.
const MATCHLIGHT = vec3f(1.0, 0.5, 0.18);

/// What `m` gives back at `s` of the light of the flame in the viewer's hand:
/// next to the eye, so whatever the eye sees it lights, with no shadow to be
/// seen.
fn matchlit(s: Surf, m: Material) -> vec3f {
  if (uniforms.glow.w <= 0.0) {
    return vec3f(0.0);
  }
  let to = uniforms.glow.xyz * ROOM.x - s.view * s.far;
  let d2 = dot(to, to);
  let facing = max(dot(normalize(s.normal + m.relief), to / sqrt(d2)), 0.0);
  // The hands that hold it are too close for the law that lights a room.
  return m.albedo * MATCHLIGHT * (uniforms.glow.w * facing / (0.35 + d2));
}

/// How strong a tunnel's bulb is that gives its full light, and a station's
/// lamps at the mouth of it.
const BULB_LIGHT = 16.0;
const MOUTH_LIGHT = 14.0;

/// How far the glass of a bulb reaches from its middle, in metres, with some
/// to spare.
const BULB_REACH = 0.3;

/// `m` as it is at `s`: the glass of a bulb in a tunnel shines as the bulb
/// lights what is about it, and one that gives no light is dark.
fn bulbGlass(in: Varying, s: Surf, m: Material) -> Material {
  if (s.kind != GLASS || !isByTrack(s) || all(m.emission == vec3f(0.0))) {
    return m;
  }
  var share = 0.0;
  for (var nth = 0; nth < BULBS; nth++) {
    let bulb = uniforms.bulbs[nth];
    if (bulb.w == 0.0) {
      break;
    }
    if (distance(bulb.xyz, in.position) * ROOM.x < BULB_REACH) {
      share = max(bulb.w, 0.0);
    }
  }
  var glass = m;
  glass.emission *= share;
  return glass;
}

/// What the bulbs along a tunnel and the lamps at its mouths add to `m` at `s`,
/// down by the track alone. Nothing shades them either.
fn bulblit(in: Varying, s: Surf, m: Material) -> vec3f {
  if (!isByTrack(s)) {
    return vec3f(0.0);
  }
  let normal = normalize(s.normal + m.relief);
  var sum = vec3f(0.0);
  for (var nth = 0; nth < BULBS; nth++) {
    let bulb = uniforms.bulbs[nth];
    if (bulb.w == 0.0) {
      break;
    }
    let to = (bulb.xyz - in.position) * ROOM.x;
    let d2 = dot(to, to);
    let facing = max(dot(normal, to) / sqrt(d2 + 1e-6), 0.0);
    let falls = facing / (0.5 + d2);
    let light =
      select(
        MOUTH_LIGHT * vec3f(0.88, 1.0, 0.81),
        BULB_LIGHT * vec3f(1.0, 0.56, 0.22),
        bulb.w > 0.0,
      );
    sum += light * (abs(bulb.w) * falls);
  }
  return m.albedo * sum;
}

/// What the flames and the bulbs near by and the match in hand add to `m` at `s`.
fn flamelit(in: Varying, s: Surf, m: Material) -> vec3f {
  return firelight(in, s.normal, m.albedo) + matchlit(s, m) + bulblit(in, s, m);
}

/// A point as the scene pass writes it: its light and how far off it is,
/// and its mirror, the share it shows and what the lamps would put there,
/// then the plane it reflects off and how fast the reflection blurs.
struct Scene {
  @location(0) light: vec4f,
  @location(1) mirror: vec4f,
  @location(2) plane: vec4f,
}

/// `light`, `lightOf`'s for `s`, with the mirror it left.
fn sceneOf(s: Surf, light: vec3f) -> Scene {
  return
    Scene(
      vec4f(light, s.far),
      vec4f(mirroring.fallback, mirroring.strength),
      vec4f(mirroring.normal, mirroring.blur),
    );
}

@fragment
fn fragmentMain(in: Varying) -> Scene {
  let s = surfOf(in);
  var m = materialOf(s);
  if (s.kind == OWNED) {
    m = ownedMark(s, in.cell >> 16u, m);
  }
  m = bulbGlass(in, s, m);
  return sceneOf(s, lightOf(s, m) + flamelit(in, s, m));
}

/// A walker, somebody's body or a creature's, leaves the room's light and
/// distance intact behind it. The mirror target holds the walker instead,
/// tagged by a negative distance.
@fragment
fn walkerFragment(in: Varying) -> @location(1) vec4f {
  let s = surfOf(in);
  return walkerOf(in, s, materialOf(s));
}

/// What a walker made of `m` leaves at `s`.
fn walkerOf(in: Varying, s: Surf, m: Material) -> vec4f {
  return vec4f(lightOf(s, m) + flamelit(in, s, m), -s.far);
}

/// What is drawn on a board, as the paper it is drawn on.
fn drawnOn(in: Varying) -> Material {
  let drawn = textureSample(board, boardSampler, in.tex).rgb;
  return matte(pow(drawn, vec3f(2.2)));
}

/// The lettered face of a badge, on the walker who wears it.
@fragment
fn badgeFragment(in: Varying) -> @location(1) vec4f {
  let m = drawnOn(in);
  return walkerOf(in, surfOf(in), m);
}

@fragment
fn boardFragment(in: Varying) -> Scene {
  let m = drawnOn(in);
  let s = surfOf(in);
  var light = lightOf(s, m) + flamelit(in, s, m);
  if (s.kind == HELD) {
    light = max(light, 0.3 * m.albedo);
  }
  return sceneOf(s, light);
}
