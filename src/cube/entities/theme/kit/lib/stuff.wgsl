// The stuffs things in a room are made of, the same on every floor: a theme
// draws its own walls, floor and ceiling and hands every other kind here.

import super::core::{Surf, Material, ROOM, toSides, wayOut, cutCorner, givenThrough, embossed, polished, matte, glowing, PLATE, HANDLE, METAL, WOOD, PLASTIC, FABRIC, GLASS, SCREEN, PAPER, FOLIAGE, RUBBER, SKIN, FLAME, TUBE};
import super::luma::luma;
import super::walls::{cornerAt, slantStands, toHalves, toSlant};
import package::gpu::shared::shader::hash::{valueNoise, fbm, unitOf, hashOf, cellHash};

/// The face's paint, or `fallback` where it carries none.
fn painted(s: Surf, fallback: vec3f) -> vec3f {
  return select(fallback, s.paint, dot(s.paint, vec3f(1.0)) > 0.0);
}

/// Whether the floor through half of side `side` of the point's room, the one
/// at its north or west end (`end` 0) or the other (1), is of its suite.
fn joinsBeside(joined: u32, side: u32, end: u32) -> bool {
  return extractBits(joined, side + 4u * end, 1u) == 1u;
}

/// Whether the floor across corner `corner` of the point's room is of its
/// suite: past the room's own slanted wall there, or in the room across.
fn joinsAcross(joined: u32, corner: u32) -> bool {
  return extractBits(joined, corner + 8u, 1u) == 1u;
}

/// Whether the point's room, a bought one, is the viewer's.
fn isViewers(bought: u32) -> bool {
  return extractBits(bought, 12u, 1u) == 1u;
}

/// Metres from the point to where the suite of its room ends, `joined` saying,
/// by joinsBeside and joinsAcross, what of the floor around the room is of it.
fn toEnd(s: Surf, joined: u32) -> f32 {
  if (any(s.square != vec2i(0))) {
    return toEndPast(s, joined);
  }
  let away = toSides(s);
  var near = ROOM.x;
  // The corners by which the suite goes on both ways.
  var turning = 15u;
  for (var side = 0u; side < 4u; side++) {
    let first = cornerAt(side, 0u);
    let second = cornerAt(side, 1u);
    let endsFirst = !joinsBeside(joined, side, 0u);
    let endsSecond = !joinsBeside(joined, side, 1u);
    if (endsFirst) {
      turning &= ~(1u << first);
    }
    if (endsSecond) {
      turning &= ~(1u << second);
    }
    let isFirst = endsFirst && !slantStands(s, first);
    let isSecond = endsSecond && !slantStands(s, second);
    if (isFirst || isSecond) {
      near = min(near, toHalves(s, side, isFirst, isSecond));
    }
    // A square half the suite's has its slanted wall between the halves, and
    // the end goes on along it.
    let isWhole = !slantStands(s, first) && !slantStands(s, second);
    if (endsFirst != endsSecond && isWhole) {
      let beside = wayOut(side);
      near = min(near, toSlant(s, beside, cutCorner(s, beside)));
    }
  }
  for (var corner = 0u; corner < 4u; corner++) {
    if (joinsAcross(joined, corner)) {
      continue;
    }
    if (slantStands(s, corner)) {
      near = min(near, toSlant(s, s.square, corner));
    } else if (extractBits(turning, corner, 1u) == 1u) {
      near = min(near, max(away[corner], away[(corner + 1u) & 3u]));
    }
  }
  return near;
}

/// `toEnd` for a point its room has behind the slanted wall of a room beside.
fn toEndPast(s: Surf, joined: u32) -> f32 {
  let away = toSides(s);
  let corner = cutCorner(s, s.square);
  // The corner is between two sides of the point's square: `back`, which its
  // room is through, and `on`, in line with that room's side of that number.
  let back = givenThrough(s, s.square);
  let on = select(corner, (corner + 1u) & 3u, back == corner);
  let side = back ^ 2u;
  let end = u32(cornerAt(back, 1u) == corner);
  let past = cornerAt(side, end);
  var near = ROOM.x;
  if (!joinsBeside(joined, side, 1u - end)) {
    near = toSlant(s, s.square, corner);
  }
  if (!joinsAcross(joined, past)) {
    near = min(near, away[on]);
  } else if (!joinsBeside(joined, on, u32(cornerAt(on, 1u) == past))) {
    near = min(near, max(away[on], away[back]));
  }
  return near;
}

/// A bought floor: `m` inside a border, lit from within so a dark room shows it
/// too, one about all the rooms of its buyer that adjoin, as `bought` has them.
/// The viewer's own is the green their map marks the room in, aglow; anybody
/// else's a silver one just made out.
fn ownedMark(s: Surf, bought: u32, m: Material) -> Material {
  let off = abs(toEnd(s, bought) - 0.16);
  let line = 1.0 - smoothstep(0.045, 0.05, off);
  if (!isViewers(bought)) {
    // Lighter than a dark floor, darker than a pale one, or ice would hide it.
    let isPale = luma(m.albedo) > 0.28;
    let silver = select(0.65, 0.12, isPale) * vec3f(0.92, 0.97, 1.05);
    let share = select(0.35, 0.6, isPale);
    return
      Material(
        mix(m.albedo, silver, share * line),
        m.emission + silver * (0.03 * line),
        mix(m.gloss, 0.6, line),
        m.relief,
      );
  }
  let halo = exp(-off * 9.0);
  let green = vec3f(0.19, 0.67, 0.16);
  return
    Material(
      mix(m.albedo, green, line),
      m.emission + green * (0.5 * line + 0.12 * halo),
      mix(m.gloss, 0.6, line),
      m.relief,
    );
}

/// Dark glass with snow behind it, as far as it is `lit`.
fn snowing(s: Surf, lit: f32) -> Material {
  let frame = u32(s.time * 24.0);
  let snow =
    unitOf(hashOf(cellHash(vec2i(floor(s.uv * 160.0)), s.seed), frame));
  let light = painted(s, vec3f(0.7, 0.75, 0.8)) * (0.25 + 0.75 * snow);
  return Material(vec3f(0.01), light * lit, 0.8, vec3f(0.0));
}

fn stuff(s: Surf) -> Material {
  let fine = valueNoise(s.uv * 90.0, 31u);
  switch s.kind {
    case PLATE: {
      return
        embossed(
          s,
          polished(vec3f(0.07, 0.08, 0.09) * (0.85 + 0.3 * fine), 0.45),
          fine,
          0.0006,
        );
    }
    case HANDLE: {
      return polished(painted(s, vec3f(0.5, 0.03, 0.025)), 0.6);
    }
    case METAL: {
      let brushed = valueNoise(vec2f(s.uv.x * 6.0, s.uv.y * 300.0), 32u);
      let steel = painted(s, vec3f(0.36, 0.38, 0.4)) * (0.85 + 0.2 * brushed);
      return embossed(s, polished(steel, 0.55), brushed, 0.0004);
    }
    case WOOD: {
      let grain = fbm(vec2f(s.uv.x * 40.0, s.uv.y * 1.5), 33u, 3);
      let wood = painted(s, vec3f(0.3, 0.17, 0.08)) * (0.65 + 0.55 * grain);
      return embossed(s, polished(wood, 0.25), grain, 0.0008);
    }
    case PLASTIC: {
      // Moulded smooth: without a highlight a black one is a hole in the room.
      return
        polished(painted(s, vec3f(0.5, 0.5, 0.48)) * (0.92 + 0.1 * fine), 0.6);
    }
    case FABRIC: {
      let weave = valueNoise(s.uv * 400.0, 34u);
      return matte(painted(s, vec3f(0.22, 0.24, 0.32)) * (0.75 + 0.35 * weave));
    }
    case GLASS: {
      return polished(painted(s, vec3f(0.03, 0.05, 0.06)), 0.95);
    }
    case SCREEN: {
      return snowing(s, 1.0);
    }
    case TUBE: {
      return snowing(s, s.live);
    }
    case PAPER: {
      return matte(painted(s, vec3f(0.7, 0.68, 0.6)) * (0.94 + 0.08 * fine));
    }
    case FOLIAGE: {
      let leaf = valueNoise(s.uv * 30.0, 35u);
      return matte(painted(s, vec3f(0.07, 0.22, 0.06)) * (0.6 + 0.7 * leaf));
    }
    case RUBBER: {
      return polished(painted(s, vec3f(0.02, 0.02, 0.02)), 0.15);
    }
    case SKIN: {
      return
        polished(painted(s, vec3f(0.6, 0.4, 0.3)) * (0.95 + 0.08 * fine), 0.2);
    }
    case FLAME: {
      // Painted paper lit from within: one flat colour, crumpled a little.
      let pulp = 0.86 + 0.2 * valueNoise(s.uv * 60.0, 37u);
      let lit = painted(s, vec3f(0.9, 0.3, 0.03)) * pulp;
      return glowing(lit * 0.4, lit * 1.5);
    }
    default: {
      return matte(painted(s, vec3f(0.5, 0.5, 0.48)) * (0.92 + 0.1 * fine));
    }
  }
}
