// The ways light takes to a point from the squares around its own, under one
// ceiling. Two things shut a way, and each shuts a half of one side of a square:
// the half of a wall that stands there, and a slanted wall, which parts the half
// next to its corner from the rest of its square. So which ways are open to a
// square is told once, for every lamp in it.

import super::core::{Surf, ROOM, inRoom, wayToward, cornerToward, halvesAt, cutCorner, isCutAt, NO_CORNER};

/// Every way open to a square.
const ALL_WAYS = 0xffu;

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

/// Which halves of one side of a square lie past the slanted wall across its
/// corner `corner`, as halvesAt tells them: the side `out`, 1 or -1, along
/// `axis` from its middle.
fn halvesPast(corner: u32, axis: u32, out: i32) -> u32 {
  let toward = wayToward(corner);
  let half = select(1u, 2u, toward[1u - axis] > 0);
  return select(0u, half, corner != NO_CORNER && toward[axis] == out);
}

/// The ways that cross the line met going along `axis` by one of `halves`, a
/// bit for each of the four that two lines of two halves make, as wayAlong
/// numbers them.
fn waysBy(halves: u32, axis: u32) -> u32 {
  return
    select(
      ((halves & 1u) * 3u) | ((halves >> 1u) * 12u),
      halves * 5u,
      axis == 1u,
    );
}

/// Which ways are open from the point to the square `by` rooms from its room,
/// a bit for each as wayAlong numbers them: x to what is before that square's
/// slanted wall, y to what is past it.
fn waysTo(s: Surf, by: vec2i) -> vec2u {
  let steps = by - s.square;
  if (any(abs(steps) > vec2i(1))) {
    return vec2u(0u);
  }
  // A point in a square that is not its room's is past that one's slanted wall.
  let isPast = any(s.square != vec2i(0));
  if (all(steps == vec2i(0))) {
    return select(vec2u(ALL_WAYS, 0u), vec2u(0u, ALL_WAYS), isPast);
  }
  let lines = vec2u(max(s.square, by));
  let own = cutCorner(s, s.square);
  let into = cutCorner(s, by);
  let isAcross = all(steps != vec2i(0));
  var open = 0u;
  var past = 0u;
  for (var first = 0u; first < 2u; first++) {
    if (steps[first] == 0) {
      continue;
    }
    let second = 1u - first;
    let leaving = halvesPast(own, first, steps[first]);
    var shut =
      waysBy(
        halvesAt(s, first, lines[first], s.square[second]) | select(
          leaving,
          ~leaving & 3u,
          isPast,
        ),
        first,
      );
    var last = first;
    if (isAcross) {
      // Through the square beside, in by one side and out by the next, on one
      // side of its slanted wall all the way.
      last = second;
      var between = s.square;
      between[first] = by[first];
      let cut = cutCorner(s, between);
      shut |=
        waysBy(halvesAt(s, second, lines[second], by[first]), second) | (waysBy(
          halvesPast(cut, first, -steps[first]),
          first,
        ) ^ waysBy(halvesPast(cut, second, steps[second]), second));
    }
    let ways = ~shut & 15u;
    let theirs = waysBy(halvesPast(into, last, -steps[last]), last);
    // Beside the point's square, one line is crossed and none is first.
    let place = select(0x11u, 1u << (4u * first), isAcross);
    open |= (ways & ~theirs) * place;
    past |= (ways & theirs) * place;
  }
  return vec2u(open, past);
}

/// How far east and south of the point lie the lines that a way from it to the
/// square `by` rooms from its room crosses.
fn toLines(s: Surf, by: vec2i) -> vec2f {
  return vec2f(max(s.square, by)) * ROOM.xz - inRoom(s).xz;
}

/// The number of the way from the point, `start` in its room's frame, to a
/// place `to` east and south of it, across the lines `lines` from it: by which
/// half it crosses each, and which it crosses first.
fn wayAlong(start: vec2f, lines: vec2f, to: vec2f) -> u32 {
  let crossed = lines / to;
  let at = start.yx + to.yx * crossed;
  let halves =
    vec2u(
      clamp(vec2i(floor(at * (2.0 / ROOM.x))) + 2, vec2i(0), vec2i(5)),
    ) & vec2u(1u);
  return select(0u, 4u, crossed.y < crossed.x) | (halves.x << 1u) | halves.y;
}

/// Whether the way that wayAlong numbers is one of `ways`.
fn isOpen(ways: u32, start: vec2f, lines: vec2f, to: vec2f) -> bool {
  return extractBits(ways, wayAlong(start, lines, to), 1u) == 1u;
}

/// Whether no wall stands between the point and a place under the same
/// ceiling: `to` east and south of the point, in the square `by` rooms from
/// its room, past that square's slanted wall `past`.
fn reaches(s: Surf, by: vec2i, to: vec2f, past: u32) -> bool {
  let ways = waysTo(s, by);
  let open = select(ways.y, ways.x, past == NO_CORNER);
  return isOpen(open, inRoom(s).xz, toLines(s, by), to);
}
