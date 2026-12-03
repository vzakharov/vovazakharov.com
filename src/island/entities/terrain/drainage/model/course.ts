import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  cross,
  length,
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

/** Where a river passes through `cell`: one point per cell, whichever reach asks. */
const riverPoint = (level: number, cell: number, bends: Bends): Vec3 =>
  cellPoint(level, cell, SHIFT * bends(cell, 0), SHIFT * bends(cell, 1));

/**
 * The stretch from `a` to `b` with its middle swung aside and each half swung
 * again, `halvings` deep, `b` left out: `part` numbers the stretch's swings, so
 * the same stretch bends the same way whoever draws it.
 */
function swung(
  a: Vec3,
  b: Vec3,
  bend: (part: number) => number,
  halvings: number,
  part = 1,
): Vec3[] {
  if (halvings === 0) return [a];
  const along = sub(b, a);
  const middle = sum(a, scaled(along, 0.5));
  const aside = scaled(
    unit(cross(middle, along)),
    SWING * length(along) * bend(part),
  );
  const m = unit(sum(middle, aside));
  return [
    ...swung(a, m, bend, halvings - 1, 2 * part),
    ...swung(m, b, bend, halvings - 1, 2 * part + 1),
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
 * at the scale below the grid. Its corners are cut `rounds` times, each
 * doubling its points: once leaves bends a narrow river can take, and a wide
 * one wants more.
 */
export function course(
  level: number,
  { cells }: Reach,
  bends: Bends,
  rounds = 1,
): Vec3[] {
  const points: Vec3[] = [];
  for (let k = 0; k + 1 < cells.length; k += 1) {
    const from = cells[k] ?? 0;
    points.push(
      ...swung(
        riverPoint(level, from, bends),
        riverPoint(level, cells[k + 1] ?? 0, bends),
        (part) => bends(from, 1 + part),
        HALVINGS,
      ),
    );
  }
  const end = cells.at(-1);
  if (end !== undefined) points.push(riverPoint(level, end, bends));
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
