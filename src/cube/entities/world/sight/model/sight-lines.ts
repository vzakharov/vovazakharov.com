import type { Sloped } from '@/scene/shared/lib/plane';

/** What lies between two places of one axis, in room sides from the north-west corner of the eye's room. */
export type Stretch = readonly [from: number, to: number];

/** A straight line that is no row's: `crossing` is how far east it crosses the eye's room's north side, and `slope` how much farther it is for each room side south. */
type Line = Sloped & { crossing: number };

/** Some of the lines there are: those inside the convex figure with these corners, each line being a point of it. */
export type Lines = readonly Line[];

/** What a line has to clear an edge by, in room sides, touching it being no way past. */
const GRAZE = 1e-9;

const eastAt = ({ crossing, slope }: Line, south: number): number =>
  crossing + slope * south;

/** Those of `lines` that `clears` has more than `GRAZE` for, it growing evenly over the figure. */
const clearing = (lines: Lines, clears: (line: Line) => number): Lines =>
  lines.flatMap((line, nth) => {
    const next = lines[(nth + 1) % lines.length] ?? line;
    const [here, there] = [clears(line) - GRAZE, clears(next) - GRAZE];
    const kept = here > 0 ? [line] : [];
    if (here > 0 === there > 0) return kept;
    const on = here / (here - there);
    return [
      ...kept,
      {
        crossing: line.crossing + (next.crossing - line.crossing) * on,
        slope: line.slope + (next.slope - line.slope) * on,
      },
    ];
  });

/** Those of `lines` that cross the row `south` of the eye within a stretch of it; none where none does. */
export const linesWithin = (
  lines: Lines,
  south: number,
  [west, east]: Stretch,
): Lines =>
  clearing(
    clearing(lines, (line) => eastAt(line, south) - west),
    (line) => east - eastAt(line, south),
  );

/**
 * The lines that go over a rectangle: those that lean east going south, then
 * those that lean west, neither by more than `most` room sides a room.
 */
export const linesOver = (
  [west, east]: Stretch,
  [north, south]: Stretch,
  most: number,
): [Lines, Lines] => {
  const upright = [
    { crossing: west, slope: 0 },
    { crossing: east, slope: 0 },
  ];
  return [
    [
      ...upright,
      { crossing: east - most * north, slope: most },
      { crossing: west - most * south, slope: most },
    ],
    [
      ...upright,
      { crossing: east + most * south, slope: -most },
      { crossing: west + most * north, slope: -most },
    ],
  ];
};

/** How far west and how far east any of `lines` gets between two rows. */
export function reachBetween(lines: Lines, [north, south]: Stretch): Stretch {
  const easts = lines.flatMap((line) => [
    eastAt(line, north),
    eastAt(line, south),
  ]);
  return [Math.min(...easts), Math.max(...easts)];
}
