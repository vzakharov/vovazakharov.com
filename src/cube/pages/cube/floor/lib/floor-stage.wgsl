// The scene pass every floor shares. The vertex stage places a vertex and
// hands the rest on, and the fragment stages make the `Surf` a theme reads and
// ask the theme — in a restroom, the restroom's own module — for the point's
// material and its light: a room's face from what it is made of, a board's
// from the texture drawn on it. They write scene light, how far off the point
// is, and the mirror the light left, which the frame fills before the lens.

import package::cube::widgets::outdoors::stage::lib::scene_output::Scene;
import package::cube::pages::cube::mesh::lib::lens_stage::{BULBS, uniforms};
import package::cube::pages::cube::mesh::lib::near_lights::{bulblight, firelight, matchlight, trainlight};
import package::cube::pages::cube::mesh::lib::vertex::Varying;
import package::cube::entities::theme::kit::lib::core::{GLASS, HELD, Material, OWNED, ROOM, SLANT_LONG, Surf, alongSlant, cutCorner, givenThrough, inRestroom, isByTrack, isCutAt, isGiven, isInMetro, isSlanted, matte, mirroring, wallOf, wayOut, wayToward};
import package::cube::entities::theme::kit::lib::restroom::{restroomLight, restroomMaterial};
import package::cube::entities::theme::kit::lib::stuff::ownedMark;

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

/// What the flames near by and the match in hand add to `m` at `s`, and, in the
/// metro, its trains, and its bulbs down by the track.
fn flamelit(in: Varying, s: Surf, m: Material) -> vec3f {
  let normal = normalize(s.normal + m.relief);
  var light =
    firelight(in.position, s.normal) + matchlight(in.position, normal);
  if (isByTrack(s)) {
    light += bulblight(in.position, normal);
  }
  if (isInMetro(s)) {
    light += trainlight(in.position, normal);
  }
  return m.albedo * light;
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
