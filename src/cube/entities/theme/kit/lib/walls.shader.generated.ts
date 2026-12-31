// Generated from walls.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CORE } from './core';

export const WALLS = wgsl(
  'cube/entities/theme/kit/lib/walls',
  /* wgsl */ `
/// Farther than any wall of the room, where there is none.
const NO_WALL = 9.0;

/// Whether a slanted wall runs across corner \`corner\` of the point's square,
/// with the point before it.
fn slantStands(s: Surf, corner: u32) -> bool {
  return isCutAt(s, s.square, corner);
}

/// The corner of a square at an end of its side \`side\`: the north or west one
/// (\`end\` 0), or the other (1).
fn cornerAt(side: u32, end: u32) -> u32 {
  let along = f32(end) - 0.5;
  let across = select(-0.5, 0.5, side < 2u);
  let runsEast = (side & 1u) == 1u;
  return
    cornerToward(select(vec2f(across, along), vec2f(along, across), runsEast));
}

/// Whether half of the wall on side \`side\` of the point's room stands before
/// the point, not behind a slanted one: the half at its north or west end
/// (\`end\` 0), or the other (1).
fn halfStands(s: Surf, side: u32, end: u32) -> bool {
  if (any(s.square != vec2i(0))) {
    return false;
  }
  return
    !slantStands(s, cornerAt(side, end)) && standsAt(
      s,
      side & 1u,
      u32(side < 2u),
      2u + end,
    );
}

/// Metres from the point to the slanted wall across corner \`corner\` of the
/// square \`by\` rooms from its room, or to its line where the squares beside
/// that one take it on.
fn toSlant(s: Surf, by: vec2i, corner: u32) -> f32 {
  let way = wayToward(corner);
  let off = inRoom(s).xz - (vec2f(by) + 0.5) * ROOM.xz;
  let root = sqrt(0.5);
  let away = (0.5 * ROOM.x - dot(off, vec2f(way))) * root;
  let along = dot(off, vec2f(vec2i(-way.y, way.x))) * root;
  // It ends on side \`corner\` and on the one after it: at each, a slanted wall
  // across the facing corner of the square beyond goes on in line with it.
  let goesEast = ((corner & 1u) == 0u) == (along < 0.0);
  let beyond = by + select(vec2i(0, way.y), vec2i(way.x, 0), goesEast);
  if (isCutAt(s, beyond, corner ^ 2u)) {
    return abs(away);
  }
  return length(vec2f(away, max(abs(along) - 0.5 * ROOM.x * root, 0.0)));
}

/// Metres from the point to side \`side\` of its square, or to the end of what is
/// kept of it: its half at the north or west end (\`first\`), the other
/// (\`second\`), or both.
fn toHalves(s: Surf, side: u32, first: bool, second: bool) -> f32 {
  let along = select(s.p.z, s.p.x, (side & 1u) == 1u);
  let middle = 0.5 * ROOM.x;
  let nearest =
    clamp(along, select(middle, 0.0, first), select(middle, ROOM.x, second));
  let away = toSides(s);
  return length(vec2f(away[side], along - nearest));
}

/// Metres from the point to the nearest wall before it that a face turned to
/// \`facing\`, east and south, does not run along: x to a straight one, y to a
/// slanted one, NO_WALL for none. A face turned to neither, as a floor is,
/// runs along no wall.
fn toWalls(s: Surf, facing: vec2f) -> vec2f {
  var near = vec2f(NO_WALL);
  let cut = cutCorner(s, s.square);
  let isOwn = all(s.square == vec2i(0));
  for (var side = 0u; side < 4u && isOwn; side++) {
    let halves = halvesAt(s, side & 1u, u32(side < 2u), 0);
    // A slanted wall's face has 0.71 of each, and runs along no straight one.
    if
      (halves == 0u || abs(
        select(facing.x, facing.y, (side & 1u) == 1u),
      ) > 0.72)
    {
      continue;
    }
    let first = (halves & 1u) != 0u && cornerAt(side, 0u) != cut;
    let second = (halves & 2u) != 0u && cornerAt(side, 1u) != cut;
    if (first || second) {
      near.x = min(near.x, toHalves(s, side, first, second));
    }
  }
  if (cut != NO_CORNER && abs(dot(facing, vec2f(wayToward(cut)))) < 1.2) {
    near.y = toSlant(s, s.square, cut);
  }
  return near;
}

/// Metres from a floor's or a ceiling's point to the nearest wall it runs up
/// to, NO_WALL in a room with none.
fn toNearestWall(s: Surf) -> f32 {
  let near = toWalls(s, vec2f(0.0));
  return min(near.x, near.y);
}

/// Metres from the point to the nearest edge of its square, wall or not.
fn toEdge(s: Surf) -> f32 {
  let away = toSides(s);
  return min(min(away.x, away.y), min(away.z, away.w));
}

/// Metres from the point to the nearest edge of its square, wall or not, a
/// slanted wall across it among them.
fn toNearestSide(s: Surf) -> f32 {
  return min(toEdge(s), toWalls(s, vec2f(0.0)).y);
}

/// Metres from a floor's or a ceiling's point to the nearest wall that ends on
/// an edge of its room from the rooms beside: one that stops at a corner, or a
/// slanted one where the half that hid it is gone.
fn toWallBeside(s: Surf) -> f32 {
  if (any(s.square != vec2i(0))) {
    return NO_WALL;
  }
  let corner = cornerToward(s.p.xz - 0.5 * ROOM.xz);
  let way = wayToward(corner);
  let line = vec2u(way > vec2i(0));
  let past = select(vec2u(1u), vec2u(4u), way > vec2i(0));
  let within = select(vec2u(2u), vec2u(3u), way > vec2i(0));
  let edges = vec2f(line) * ROOM.xz;
  var near = NO_WALL;
  if (standsAt(s, 0u, line.x, past.y) || standsAt(s, 1u, line.y, past.x)) {
    near = length(s.p.xz - edges);
  }
  if (s.around == 0u) {
    return near;
  }
  for (var axis = 0u; axis < 2u; axis++) {
    if (standsAt(s, axis, line[axis], within[1u - axis])) {
      continue;
    }
    var beside = vec2i(0);
    beside[axis] = way[axis];
    var facing = way;
    facing[axis] = -way[axis];
    let theirs = cornerToward(vec2f(facing));
    if (isCutAt(s, beside, theirs)) {
      near = min(near, toSlant(s, beside, theirs));
    }
  }
  return near;
}
`,
  CORE,
);
