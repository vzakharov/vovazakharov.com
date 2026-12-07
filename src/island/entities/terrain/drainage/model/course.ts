import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  cross,
  length,
  R,
  scaled,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';

import { cellPoint } from './drainage-grid';
import type { Reach } from './reaches';

/** A value on `[−1, 1)` per cell and part, the same for the same world. */
type Bends = (cell: number, part: number) => number;

const BENDS = roll.struct({
  rivers: roll.struct({
    bend: roll.over(
      roll.key({ cell: roll.int, part: roll.int }),
      roll.uniform(-1, 1),
    ),
  }),
});

/** World `N`'s bends, as `H(N, ·)` rolls them. */
export function worldBends(world: string): Bends {
  const { bend } = rollWith(BENDS, pathHash(world)).rivers;
  return (cell, part) => bend.at({ cell, part });
}

/** How far off its cell's centre a river passes at most, in cell steps. */
const SHIFT = 0.35;
/** How far a stretch's middle swings aside at most, in the stretch's lengths. */
const SWING = 0.28;
/** How many times each stretch between two cells is halved and swung. */
const HALVINGS = 2;
/** A river this many times the least builds a delta where it meets the sea. */
const DELTA_FROM = 30;
/** How far apart a delta's outer arms end, in cell steps. */
const DELTA_SPREAD = 0.45;

/** The fine ground's height over a direction, metres: what a course is drawn down onto. */
export type Ground = (p: Vec3) => number;

/**
 * A point of a course drawn onto the ground moves at most this far toward the
 * lowest ground near it, metres, and a swung point at most `LOW_SWING` of its
 * stretch's length: the grid's cells are kilometres across, so a course
 * through their river points crosses spurs the fine ground raises hundreds of
 * metres over its water, and a valley carved through each is a canyon.
 */
const LOW_REACH = 1200;
const LOW_SWING = 0.3;
/**
 * A move is taken only where the ground is lower by more than this many
 * metres a metre moved, so a course keeps its line across flat ground.
 */
const LOW_PULL = 0.03;
/** How many times the search around a point halves its step. */
const LOW_STEPS = 4;

/**
 * `p` moved toward the lowest of `ground` along each of `axes` (unit, at
 * `p`), within `reach` (on the unit sphere): a pattern search from half that,
 * halving `LOW_STEPS` times, each move paying `LOW_PULL` for its distance.
 */
function lowest(
  ground: Ground,
  p: Vec3,
  axes: readonly Vec3[],
  reach: number,
): Vec3 {
  const cost = (q: Vec3) => ground(q) + LOW_PULL * R * length(sub(q, p));
  let best = p;
  let least = cost(p);
  let step = reach / 2;
  const moves = grid(axes.length);
  for (let k = 0; k < LOW_STEPS; k += 1, step /= 2) {
    const from = best;
    for (const offsets of moves) {
      let q = from;
      for (const [a, axis] of axes.entries())
        q = sum(q, scaled(axis, step * (offsets[a] ?? 0)));
      const at = cost(q);
      if (at < least) {
        least = at;
        best = q;
      }
    }
  }
  return unit(best);
}

/** Every offset in `{−1, 0, 1}` along each of `count` axes, but none at all. */
function grid(count: number): number[][] {
  let all: number[][] = [[]];
  for (let k = 0; k < count; k += 1)
    all = all.flatMap((rest) => [-1, 0, 1].map((o) => [...rest, o]));
  return all.filter((offsets) => offsets.some(Boolean));
}

/** Two unit axes across the sphere at unit `p`. */
function across(p: Vec3): [Vec3, Vec3] {
  const east = unit(cross(Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], p));
  return [east, cross(p, east)];
}

/**
 * Where a river passes through `cell`: one point per cell, whichever reach
 * asks, moved onto the low ground near it where `ground` is given.
 */
function riverPoint(
  level: number,
  cell: number,
  bends: Bends,
  ground?: Ground,
): Vec3 {
  const p = cellPoint(
    level,
    cell,
    SHIFT * bends(cell, 0),
    SHIFT * bends(cell, 1),
  );
  return ground === undefined ? p : lowest(ground, p, across(p), LOW_REACH / R);
}

/**
 * The stretch from `a` to `b` with its middle swung aside and each half swung
 * again, `halvings` deep, `b` left out: `part` numbers the stretch's swings, so
 * the same stretch bends the same way whoever draws it. Each middle is moved
 * aside onto the low ground near it where `ground` is given.
 */
function swung(
  a: Vec3,
  b: Vec3,
  bend: (part: number) => number,
  halvings: number,
  ground?: Ground,
  part = 1,
): Vec3[] {
  if (halvings === 0) return [a];
  const along = sub(b, a);
  const middle = sum(a, scaled(along, 0.5));
  const side = unit(cross(middle, along));
  const aside = scaled(side, SWING * length(along) * bend(part));
  const swing = unit(sum(middle, aside));
  const m =
    ground === undefined
      ? swing
      : lowest(
          ground,
          swing,
          [side],
          Math.min(LOW_REACH / R, LOW_SWING * length(along)),
        );
  return [
    ...swung(a, m, bend, halvings - 1, ground, 2 * part),
    ...swung(m, b, bend, halvings - 1, ground, 2 * part + 1),
  ];
}

/** One pass of corner cutting, the ends held. */
function rounded(points: readonly Vec3[]): Vec3[] {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || points.length < 3) return [...points];
  const out: Vec3[] = [first];
  for (let k = 0; k + 1 < points.length; k += 1) {
    const a = points[k] ?? first;
    const b = points[k + 1] ?? last;
    out.push(
      unit(sum(scaled(a, 0.75), scaled(b, 0.25))),
      unit(sum(scaled(a, 0.25), scaled(b, 0.75))),
    );
  }
  out.push(last);
  return out;
}

/**
 * `reach`'s course as directions, downstream: through each of its cells'
 * river points, so reaches meet where they join, and meandering between them
 * at the scale below the grid, along the low ground of `ground` where it is
 * given. Its corners are cut `rounds` times, each doubling its points: once
 * leaves bends a narrow river can take, and a wide one wants more.
 */
export function course(
  level: number,
  { cells }: Reach,
  bends: Bends,
  rounds = 1,
  ground?: Ground,
): Vec3[] {
  const points: Vec3[] = [];
  let from = cells[0] ?? 0;
  let a = riverPoint(level, from, bends, ground);
  for (let k = 0; k + 1 < cells.length; k += 1) {
    const to = cells[k + 1] ?? 0;
    const b = riverPoint(level, to, bends, ground);
    const bent = from;
    points.push(
      ...swung(a, b, (part) => bends(bent, 1 + part), HALVINGS, ground),
    );
    [from, a] = [to, b];
  }
  if (cells.length > 0) points.push(a);
  let cut = points;
  for (let round = 0; round < rounds; round += 1) cut = rounded(cut);
  return cut;
}

/**
 * Where along a reach of `cells` cells each point of its `course`, cut
 * `rounds` times, lies: how many cells down from the reach's first, fractions
 * between two.
 */
export function courseSteps(cells: number, rounds = 1): number[] {
  const stretch = 2 ** HALVINGS;
  let steps = Array.from(
    { length: stretch * (cells - 1) + 1 },
    (_, k) => k / stretch,
  );
  for (let round = 0; round < rounds && steps.length > 2; round += 1) {
    const cut = [0];
    for (let k = 0; k + 1 < steps.length; k += 1) {
      const a = steps[k] ?? 0;
      const b = steps[k + 1] ?? 0;
      cut.push(0.75 * a + 0.25 * b, 0.25 * a + 0.75 * b);
    }
    cut.push(cells - 1);
    steps = cut;
  }
  return steps;
}

/** A course turning more than this at a point, radians, is bent through it on a curve. */
const TURN = 0.2;
/** A segment is split into at most this many. */
const MOST_PIECES = 4;

/** The angle between `u` and `v`, radians; 0 when either is zero. */
function angleOf(u: Vec3, v: Vec3): number {
  const size = length(u) * length(v);
  return size > 0
    ? Math.atan2(length(cross(u, v)), u[0] * v[0] + u[1] * v[1] + u[2] * v[2])
    : 0;
}

/**
 * `points`, a course, with every segment that turns more than `TURN` at
 * either end split along a Catmull–Rom curve through its neighbours, a piece
 * per `TURN` of the larger turn, so its banks curve rather than corner; and
 * `steps`, one per point, carried along linearly. The points of `points` are
 * kept, each where it was.
 */
export function curved(
  points: readonly Vec3[],
  steps: readonly number[],
): { points: Vec3[]; steps: number[] } {
  const out: Vec3[] = [];
  const outSteps: number[] = [];
  const at = (k: number): Vec3 =>
    points[Math.min(points.length - 1, Math.max(0, k))] ?? [0, 0, 1];
  const turn = (k: number) =>
    k <= 0 || k >= points.length - 1
      ? 0
      : angleOf(sub(at(k), at(k - 1)), sub(at(k + 1), at(k)));
  for (let k = 0; k + 1 < points.length; k += 1) {
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    const s1 = steps[k] ?? 0;
    const s2 = steps[k + 1] ?? s1;
    out.push(p1);
    outSteps.push(s1);
    const pieces = Math.min(
      MOST_PIECES,
      Math.ceil(Math.max(turn(k), turn(k + 1)) / TURN),
    );
    for (let piece = 1; piece < pieces; piece += 1) {
      const t = piece / pieces;
      const t2 = t * t;
      const t3 = t2 * t;
      const weights = [
        -0.5 * t3 + t2 - 0.5 * t,
        1.5 * t3 - 2.5 * t2 + 1,
        -1.5 * t3 + 2 * t2 + 0.5 * t,
        0.5 * t3 - 0.5 * t2,
      ] as const;
      out.push(
        unit(
          sum(
            sum(scaled(p0, weights[0]), scaled(p1, weights[1])),
            sum(scaled(p2, weights[2]), scaled(p3, weights[3])),
          ),
        ),
      );
      outSteps.push(s1 + (s2 - s1) * t);
    }
  }
  const last = points.at(-1);
  if (last !== undefined) {
    out.push(last);
    outSteps.push(steps.at(-1) ?? 0);
  }
  return { points: out, steps: outSteps };
}

/**
 * The arms `reach` splits into where it meets the sea, besides its own course:
 * none unless it carries `DELTA_FROM` times `least`, else two leaving its last
 * point on land for the shore either side of its mouth.
 */
export function deltaArms(
  level: number,
  reach: Reach,
  bends: Bends,
  least: number,
): Vec3[][] {
  const mouth = reach.cells.at(-1);
  const last = reach.cells.at(-2);
  if (reach.into !== 'sea' || mouth === undefined || last === undefined)
    return [];
  if (reach.discharge < DELTA_FROM * least) return [];
  const from = riverPoint(level, last, bends);
  const to = riverPoint(level, mouth, bends);
  const along = sub(to, from);
  const aside = scaled(unit(cross(from, along)), DELTA_SPREAD * length(along));
  return [-1, 1].map((side) => {
    const end = unit(sum(to, scaled(aside, side)));
    return rounded([
      ...swung(from, end, (part) => bends(mouth, 2 + side + 8 * part), 1),
      end,
    ]);
  });
}

/** A river's width where it carries `discharge` m³/s, metres: the regime law `w ∝ √Q`. */
export const riverWidth = (discharge: number): number =>
  6 * Math.sqrt(Math.max(0, discharge));
