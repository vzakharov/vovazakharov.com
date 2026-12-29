// A point lit by the ceiling lamps of its room and of the eight around it, past
// the walls the room knows of: the cost is the same on floor 66 as on floor 1,
// light is the same from either side of an open edge, and a room whose lamps
// failed takes its neighbours' through its doorways.

import super::core::{Surf, Material, Mirror, mirroring, ROOM, PLASTIC, repeated, inRoom, isSlanted, cornerToward, wayOut, litAt, standsAt, NO_CORNER, slantOf, cutCorner, isCutAt, isGiven, givenThrough};
import super::walls::{toWalls, toNearestWall, toWallBeside};
import package::gpu::shared::shader::hash::{hashOf, unitOf};

/// A floor's lamps: a square grid of panels in each room's ceiling.
struct Lamps {
  /// Their colour times their strength.
  colour: vec3f,
  /// The light left with every lamp off.
  ambient: vec3f,
  /// Panels along each side of the ceiling, and one panel's size in metres.
  grid: i32,
  size: vec2f,
  /// The share of rooms whose lamps stutter: lit ones dip, failed ones try
  /// to start.
  stutter: f32,
}

/// The shared clock's ticks in a second, in an hour, and in a stuttering
/// room's four-second spell.
const TICK_RATE = 12u;
const HOUR_TICKS = TICK_RATE * 3600u;
const SPELL_TICKS = TICK_RATE * 4u;

/// The column and row on its floor, each modulo 64, of the room `by` rooms
/// east and south of the point's.
fn placeOf(s: Surf, by: vec2i) -> vec2u {
  return vec2u(vec2i(s.cell) - s.square + by) & vec2u(63u);
}

/// The lamps of the room `by` rooms east and south of the point's right
/// now, 0 to 1. A stuttering room's fits come in four-second spells on the
/// shared clock, so two viewers see the same flash, and are rolled from its
/// place on the floor, so every room around it sees them too.
fn lampLevel(s: Surf, by: vec2i, stutter: f32) -> f32 {
  let lit = litAt(s, by);
  let place = placeOf(s, by);
  let word = hashOf(place.x | (place.y << 8u), 0x1au);
  if (unitOf(word) >= stutter) {
    return lit;
  }
  let tick = u32(s.time * f32(TICK_RATE)) + s.hour * HOUR_TICKS;
  if (unitOf(hashOf(word ^ 0x77u, tick / SPELL_TICKS)) >= 0.35) {
    return lit;
  }
  let fit = unitOf(hashOf(word, tick));
  return select(lit, 0.75 - 0.6 * lit, fit < 0.3);
}

/// The slanted wall that `at`, a point of the square `by` rooms from the
/// point's room, is past, by its corner; NO_CORNER past none. `at` is in that
/// square's own frame.
fn pastSlant(s: Surf, by: vec2i, at: vec2f) -> u32 {
  let off = at - 0.5 * ROOM.xz;
  let corner = cornerToward(off);
  let isCut = isCutAt(s, by, corner);
  let isPast = abs(off.x) + abs(off.y) > 0.5 * ROOM.x;
  return select(NO_CORNER, corner, isCut && isPast);
}

/// Whether no wall stands between the point and a place under the same
/// ceiling: `to` east and south of the point, in the square `by` rooms from
/// its room, past that square's slanted wall `past`. The way there is followed
/// square by square: out through the line between two where no half of a wall
/// stands, and never across a square's slanted wall.
fn reaches(s: Surf, by: vec2i, to: vec2f, past: u32) -> bool {
  var square = s.square;
  let steps = by - square;
  if (any(abs(steps) > vec2i(1))) {
    return false;
  }
  var behind = NO_CORNER;
  if (any(square != vec2i(0))) {
    behind = cutCorner(s, square);
  }
  // How far along the way it crosses each line, 2 for one it does not.
  let start = inRoom(s).xz;
  let lines = max(square, by);
  var crossed =
    select(
      vec2f(2.0),
      (vec2f(lines) * ROOM.xz - start) / to,
      steps != vec2i(0),
    );
  for (var i = 0; i < abs(steps.x) + abs(steps.y); i++) {
    let axis = u32(crossed.y < crossed.x);
    let at = start + to * crossed[axis];
    let half = clamp(i32(floor(2.0 * at[1u - axis] / ROOM.x)) + 2, 0, 5);
    if
      (standsAt(s, axis, u32(lines[axis]), u32(half)) || pastSlant(
        s,
        square,
        at - vec2f(square) * ROOM.xz,
      ) != behind)
    {
      return false;
    }
    square[axis] = by[axis];
    behind = pastSlant(s, square, at - vec2f(square) * ROOM.xz);
    crossed[axis] = 2.0;
  }
  return behind == past;
}

/// The room whose lamps hang in the square `by` rooms away, past its slanted
/// wall `past`: that square's own, or, past one, the room it gave the floor to.
fn ownerOf(s: Surf, by: vec2i, past: u32) -> vec2i {
  let isTheirs = past != NO_CORNER && isGiven(s, by);
  return select(by, by + wayOut(givenThrough(s, by)), isTheirs);
}

/// Whether the lamp panel nearest `at`, a ceiling point of the square `by`
/// rooms away, hangs there at all: none does where a slanted wall would cut
/// it. `at` is in that square's own frame.
fn hangs(s: Surf, by: vec2i, at: vec2f, grid: i32, size: vec2f) -> bool {
  let pitch = ROOM.xz / f32(grid);
  let off = (floor(at / pitch) + 0.5) * pitch - 0.5 * ROOM.xz;
  let isCut = isCutAt(s, by, cornerToward(off));
  // Both a slanted wall and the corner of a panel run at 45 degrees to it.
  let away = abs(abs(off.x) + abs(off.y) - 0.5 * ROOM.x);
  return !isCut || away > 0.5 * (size.x + size.y) + 0.1;
}

/// 1 on a lamp panel at a ceiling point, 0 off it, for `grid` panels a side,
/// each `size` metres.
fn lampMask(s: Surf, grid: i32, size: vec2f) -> f32 {
  if (!hangs(s, s.square, s.p.xz, grid, size)) {
    return 0.0;
  }
  return 1.0 - smoothstep(0.0, 0.03, panelEdge(s.p.xz, grid, size));
}

/// `lampMask` blurred `soft` metres across, as a floor short of glass
/// mirrors it: the panel spreads into a dimmer glow holding the light it
/// had, as the frame's own blur of a panel it shows does, so the two agree
/// where one gives way to the other.
fn lampBlur(at: vec2f, grid: i32, size: vec2f, soft: f32) -> f32 {
  let half = 0.5 * max(soft, 0.03);
  let spread = size / (size + vec2f(soft));
  return
    (1.0 - smoothstep(-half, half, panelEdge(at, grid, size)))
      * spread.x
      * spread.y;
}

/// How far ceiling point `at` lies outside the nearest of `grid` panels a
/// side, each `size` metres: negative inside one.
fn panelEdge(at: vec2f, grid: i32, size: vec2f) -> f32 {
  let pitch = ROOM.xz / f32(grid);
  let off = repeated(at, pitch);
  let edge = abs(off) - size * 0.5;
  return max(edge.x, edge.y);
}

/// How much light a point takes from the lamps of its room and of the
/// eight around it: x what it scatters, y what it throws back at the eye as
/// a highlight, z what hangs in the air about it whichever way it faces and
/// however high it is. A lamp's light dies out a room's side away, so a point
/// on an open edge takes the same from the rooms either side of it.
fn lampReach(s: Surf, normal: vec3f, gloss: f32, lamps: Lamps) -> vec3f {
  let at = inRoom(s);
  let pitch = ROOM.xz / f32(lamps.grid);
  let power = mix(6.0, 600.0, gloss * gloss);
  // A polished floor mirrors the panels themselves, which is its highlight.
  let glinting = gloss > 0.0 && s.normal.y <= 0.9;
  var sum = vec3f(0.0);
  for (var south = -1; south <= 1; south++) {
    for (var east = -1; east <= 1; east++) {
      let by = vec2i(east, south);
      let own = lampLevel(s, by, lamps.stutter);
      let isCut = slantOf(s, by) != 0u;
      if (own <= 0.0 && !isCut) {
        continue;
      }
      for (var i = 0; i < lamps.grid; i++) {
        for (var j = 0; j < lamps.grid; j++) {
          let lamp =
            vec3f(
              (f32(east * lamps.grid + i) + 0.5) * pitch.x,
              ROOM.y - 0.05,
              (f32(south * lamps.grid + j) + 0.5) * pitch.y,
            );
          let to = lamp - at;
          let h2 = dot(to.xz, to.xz);
          let span = 1.0 - h2 * h2 / (ROOM.x * ROOM.x * ROOM.x * ROOM.x);
          if (span <= 0.0) {
            continue;
          }
          var level = own;
          var past = NO_CORNER;
          if (isCut) {
            let place = lamp.xz - vec2f(by) * ROOM.xz;
            if (!hangs(s, by, place, lamps.grid, lamps.size)) {
              continue;
            }
            past = pastSlant(s, by, place);
            if (past != NO_CORNER) {
              level = lampLevel(s, ownerOf(s, by, past), lamps.stutter);
            }
          }
          if (level <= 0.0 || !reaches(s, by, to.xz, past)) {
            continue;
          }
          let shine = level * span * span;
          let d2 = dot(to, to);
          let l = to / sqrt(d2);
          // A panel shines mostly down, and less with distance.
          let falloff = shine * (0.3 + 0.7 * max(l.y, 0.0)) / (1.0 + 0.35 * d2);
          let facing = max(dot(normal, l), 0.0);
          var glint = 0.0;
          if (glinting) {
            let half = normalize(l - s.view);
            glint =
              pow(max(dot(normal, half), 0.0), power) * (power + 8.0) / 25.0;
          }
          sum +=
            vec3f(
              facing * falloff,
              facing * glint * falloff,
              shine / (1.0 + 0.35 * h2),
            );
        }
      }
    }
  }
  return sum;
}

<<<<<<< HEAD
/// How much farther off a wall counts for a wall it meets at more than a right
/// angle: the two shut in less of the corner between them, and it darkens less.
const OBTUSE = 0.25;

/// The dimming where surfaces meet: a floor or ceiling toward the walls
/// that stand on it — its room's own, and those that end on its edges from
/// the rooms beside, so the dimming runs on across an open edge — and a wall
/// toward the floor, the ceiling and the walls it joins.
fn cornerShade(s: Surf) -> f32 {
  let reach = 0.7;
  var near = 0.0;
  if (abs(s.normal.y) > 0.5) {
    near = min(toNearestWall(s), toWallBeside(s));
  } else {
    let slanted = isSlanted(s);
    let joined =
      toWalls(s) + select(vec2f(0.0, OBTUSE), vec2f(OBTUSE, 0.0), slanted);
    near = min(min(s.p.y, ROOM.y - s.p.y), min(joined.x, joined.y));
=======
/// How far a corner dims what meets in it, in metres.
const CORNER_REACH = 0.7;

/// How dim a corner `near` metres off makes a point, 0 to 1.
fn cornerDim(near: f32) -> f32 {
  let dim = 1.0 - smoothstep(0.0, CORNER_REACH, near);
  return dim * dim;
}

/// How far a point of a floor or ceiling is from the walls that stand on it:
/// its room's own, and those that end on its corners from the rooms beside, so
/// that the dimming runs on across an open edge.
fn wallsNear(s: Surf) -> f32 {
  let toSide = toSides(s);
  var near = CORNER_REACH;
  for (var side = 0u; side < 4u; side++) {
    if (closedAt(s, side)) {
      near = min(near, toSide[side]);
      continue;
    }
    for (var turn = 1u; turn < 4u; turn += 2u) {
      let end = (side + turn) & 3u;
      if (!closedAt(s, end) && wallBeside(s, side, turn == 1u)) {
        near = min(near, length(vec2f(toSide[side], toSide[end])));
      }
    }
>>>>>>> origin/main
  }
  return near;
}

/// How far a point of a wall is from the floor, the ceiling and the walls the
/// wall joins, which are the pair it does not run along.
fn wallEndsNear(s: Surf) -> f32 {
  let toSide = toSides(s);
  var near = min(s.p.y, ROOM.y - s.p.y);
  let first = select(0u, 1u, abs(s.normal.x) > abs(s.normal.z));
  for (var side = first; side < 4u; side += 2u) {
    if (closedAt(s, side)) {
      near = min(near, toSide[side]);
    }
  }
  return near;
}

/// The dimming where surfaces meet: a floor or ceiling toward the walls, a wall
/// toward its ends, and what curves from the one way to the other by its lean,
/// with no edge on it where it stops being a wall.
fn cornerShade(s: Surf) -> f32 {
  let lying = smoothstep(0.4, 0.9, abs(s.normal.y));
  var dim = 0.0;
  if (lying > 0.0) {
    dim += lying * cornerDim(wallsNear(s));
  }
  if (lying < 1.0) {
    dim += (1.0 - lying) * cornerDim(wallEndsNear(s));
  }
  return 1.0 - 0.45 * dim;
}

/// How much brighter a panel is to look at than the room it lights.
const GLARE = 8.0;

/// What a ceiling gives off at the point: the lamps' glare inside a panel.
fn lampGlow(s: Surf, lamps: Lamps) -> vec3f {
  return
    lamps.colour * (GLARE
      * lampMask(s, lamps.grid, lamps.size)
      * lampLevel(s, vec2i(0), lamps.stutter));
}

/// How much of a polished floor's relief bends what it mirrors.
const RIPPLE = 0.15;

/// How many metres a floor's reflection blurs per metre the mirrored ray
/// runs, on a floor of no gloss at all.
const BLUR = 0.15;

/// How much of the lamps' light the air about a point passes on to it.
const FILL = 0.16;

/// How many metres a moulded skin blurs what it mirrors per metre the
/// mirrored ray runs.
const SKIN_BLUR = 0.15;

/// The panels of the point's room and the rooms around as a mirror at it
/// facing `plane` shows them, blurred `blur` metres a metre.
fn panelsMirrored(s: Surf, plane: vec3f, blur: f32, lamps: Lamps) -> vec3f {
  let ray = reflect(s.view, plane);
  if (ray.y <= 0.001) {
    return vec3f(0.0);
  }
  let at = inRoom(s);
  let hit = at + ray * ((ROOM.y - at.y) / ray.y);
  // Past the rooms around, the ceiling mirrored is taken for theirs.
  let by = clamp(vec2i(floor(hit.xz / ROOM.xz)), vec2i(-1), vec2i(1));
  let place = hit.xz - vec2f(by) * ROOM.xz;
  let past = pastSlant(s, by, place);
  if
    (!hangs(s, by, place, lamps.grid, lamps.size) || !reaches(
      s,
      by,
      hit.xz - at.xz,
      past,
    ))
  {
    return vec3f(0.0);
  }
  let level = lampLevel(s, ownerOf(s, by, past), lamps.stutter);
  let soft = blur * length(hit - at);
  return
    lamps.colour
      * (GLARE * level)
      * lampBlur(hit.xz, lamps.grid, lamps.size, soft);
}

/// The point lit by the lamps around it: their direct light and what the
/// air passes on, the ambient and their highlights on anything polished. A
/// polished floor is left a mirror, which the frame fills with what it shows
/// along the reflection, or, where it shows nothing there, with the panels
/// of the rooms around mirrored in it.
fn roomLight(s: Surf, m: Material, lamps: Lamps) -> vec3f {
  let normal = normalize(s.normal + m.relief);
  let reach = lampReach(s, normal, m.gloss, lamps);
  let shade = cornerShade(s);
  let light = lamps.ambient + lamps.colour * (reach.x + FILL * reach.z);
  // A polished thing mirrors more the more it is looked along.
  let along = pow(1.0 - max(dot(normal, -s.view), 0.0), 5.0);
  let mirror = m.gloss * (0.04 + 0.96 * along);
  var colour =
    m.albedo * light * shade
      + m.emission
      + lamps.colour * (reach.y * mirror * shade);
  if (s.kind == PLASTIC) {
    // Plastic is too small and too rounded for the frame to mirror in: it
    // carries the panels' own blurred image, which is its highlight.
    colour +=
      panelsMirrored(
        s,
        normal,
        SKIN_BLUR,
        lamps,
      ) * ((0.04 + 0.96 * along) * shade);
  } else if (m.gloss > 0.0 && s.normal.y > 0.9) {
    // The floor mirrors off its plane, its relief only rippling what it
    // shows: relief steep at every joint between boards would throw single
    // pixels' rays onto a panel, and the floor would sparkle.
    let plane = normalize(s.normal + RIPPLE * m.relief);
    let blur = BLUR * (1.0 - m.gloss);
    mirroring =
      Mirror(mirror, plane, blur, panelsMirrored(s, plane, blur, lamps));
  }
  return colour;
}
