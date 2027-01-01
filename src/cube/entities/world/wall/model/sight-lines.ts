/** A point of the eye's frame: room sides from the north-west corner of its room, x east, y south. */
export type Point = readonly [number, number];

/**
 * The left normals still open to a straight line through every opening walked
 * so far, as an arc of angles `lo..hi`, no wider than half a turn. `'any'`
 * before the first opening.
 */
type Arc = { lo: number; hi: number } | 'any';

/** The straight lines through a chain of openings: which way their normals may point, and each opening's ends. */
export type Lines = {
  arc: Arc;
  lefts: readonly Point[];
  rights: readonly Point[];
};

/** Every line there is. */
export const ANY_LINE: Lines = { arc: 'any', lefts: [], rights: [] };

const TURN = 2 * Math.PI;
const QUARTER = Math.PI / 2;
/** How far a line may miss an opening's edge and still count as through it. */
const GRAZE = 1e-9;

const apart = ([ax, ay]: Point, [bx, by]: Point): Point => [ax - bx, ay - by];

/**
 * The arc whose normals `n` keep `n · w ≥ 0`, within `arc`; null once none do.
 * A half-turn arc meeting a half-plane is one arc, so `lo..hi` stays whole.
 */
function narrowed(arc: Arc, [wx, wy]: Point): Arc | null {
  if (Math.hypot(wx, wy) < GRAZE) return arc;
  const facing = Math.atan2(wy, wx);
  if (arc === 'any') return { lo: facing - QUARTER, hi: facing + QUARTER };
  const centre =
    facing + TURN * Math.round((arc.lo + arc.hi) / 2 / TURN - facing / TURN);
  const lo = Math.max(arc.lo, centre - QUARTER);
  const hi = Math.min(arc.hi, centre + QUARTER);
  return lo <= hi + GRAZE ? { lo, hi: Math.max(lo, hi) } : null;
}

/** `arc` narrowed by each of `ws` in turn; null once it closes. */
function narrowedAll(arc: Arc, ws: readonly Point[]): Arc | null {
  let open = arc;
  for (const w of ws) {
    const next = narrowed(open, w);
    if (next === null) return null;
    open = next;
  }
  return open;
}

/**
 * Those of `lines` that go between `left` and `right` too, with `left` on their
 * left; null where none does.
 *
 * A line through a chain of openings has each one's left end on its left and
 * right end on its right, so its left normal `n` keeps
 * `n · (left_i − right_j) ≥ 0` for every pair of openings: each opening narrows
 * the arc of normals by a half-plane per opening before it.
 */
export function linesThrough(
  { arc, lefts, rights }: Lines,
  left: Point,
  right: Point,
): Lines | null {
  const open = narrowedAll(arc, [
    apart(left, right),
    ...lefts.map((before) => apart(before, right)),
    ...rights.map((before) => apart(left, before)),
  ]);
  return open === null
    ? null
    : { arc: open, lefts: [...lefts, left], rights: [...rights, right] };
}

/** What a line has to go over of a room's corner, in room sides, touching it being no sight of the room. */
const CLIP = 1e-6;

/** Whether any of `lines` goes over the room whose north-west corner is at `at`: one that does goes through one of its diagonals. */
export function goOver(lines: Lines, [x, y]: Point): boolean {
  const [west, east] = [x + CLIP, x + 1 - CLIP];
  const [north, south] = [y + CLIP, y + 1 - CLIP];
  return (
    [
      { a: [west, north], b: [east, south] },
      { a: [east, north], b: [west, south] },
    ] as const
  ).some(
    ({ a, b }) =>
      linesThrough(lines, a, b) !== null || linesThrough(lines, b, a) !== null,
  );
}
