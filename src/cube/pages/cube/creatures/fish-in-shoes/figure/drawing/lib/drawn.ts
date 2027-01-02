/**
 * What of the drawing the fish is built by, read off its maker's own lines: in
 * the sheet's units, right and down, a thousand of them to its height.
 */

import { FISH_IN_SHOES } from '@/cube/features/creatures';

export type Dot = readonly [right: number, down: number];
export type Line = readonly Dot[];
export type LineName = keyof typeof FISH_IN_SHOES;

/** Half the width of a marker's line, and of a ballpoint's. */
export const MARKER_HALF = 9;
export const PEN_HALF = 2.4;

const { ink } = FISH_IN_SHOES.eye;

/** The pens as they look on the paper, which shows through a marker where it went over once. */
export const FISH_PENS = {
  red: 0xba_3a_5f,
  redTwice: 0x9c_1c_46,
  violet: 0xcf_48_ea,
  ink,
  blue: 0x3a_37_a8,
  water: 0x57_c1_e1,
  /** What is dark: the inside of its mouth, and of a shoe with nothing in it. */
  gullet: 0x5a_10_2c,
  within: 0x15_13_4e,
  bare: 0xf4_f1_e8,
} as const;

/** Where its legs come out of its belly, which is what the rest of it is told from, and the ground its soles are on. */
export const LEGS_ROOT = [258, 645] as const satisfies Dot;
export const GROUND = 838;

const dotsOf = (name: LineName): Line => {
  const { points }: { points: readonly number[] } = FISH_IN_SHOES[name];
  return points.flatMap((right, at): Dot[] => {
    const down = points[at + 1];
    return at % 2 === 1 || down === undefined ? [] : [[right, down]];
  });
};

/** How far `dot` is off the straight way from `from` to `to`. */
function offLine([x, y]: Dot, from: Dot, to: Dot): number {
  const [over, down] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(over, down);
  const [right, below] = [x - from[0], y - from[1]];
  return long < 1e-6
    ? Math.hypot(right, below)
    : Math.abs(over * below - down * right) / long;
}

/** `line` without the dots it goes no more than `within` off its way for the lack of. */
function thinned(line: Line, within: number): Line {
  const [first, last] = [line[0], line.at(-1)];
  if (first === undefined || last === undefined || line.length < 3) return line;
  let [farthest, split] = [within, 0];
  for (const [at, dot] of line.entries()) {
    const off = offLine(dot, first, last);
    if (off > farthest) [farthest, split] = [off, at];
  }
  return split === 0
    ? [first, last]
    : [
        ...thinned(line.slice(0, split + 1), within).slice(0, -1),
        ...thinned(line.slice(split), within),
      ];
}

/** The line called `name`, or the dots `from` to `to` of it, as straight as leaves it where it was. */
export const lineDrawn = (
  name: LineName,
  within = 0.7,
  [from, to]: readonly [number, number] = [0, Infinity],
): Line => thinned(dotsOf(name).slice(from, to), within);

/** `line` with dots no farther apart than `apart`. */
export const dense = (line: Line, apart: number): Line =>
  line.flatMap((dot, at): Dot[] => {
    const next = line[at + 1];
    if (next === undefined) return [dot];
    const [over, down] = [next[0] - dot[0], next[1] - dot[1]];
    const steps = Math.max(1, Math.ceil(Math.hypot(over, down) / apart));
    return Array.from({ length: steps }, (_, step) => [
      dot[0] + (over * step) / steps,
      dot[1] + (down * step) / steps,
    ]);
  });

/** How high and how low a marker's `line` of close dots goes at `right` of the sheet, as wide as it is. */
export function spanAt(
  line: Line,
  right: number,
): readonly [top: number, bottom: number] {
  let [top, bottom] = [Infinity, -Infinity];
  for (const [x, y] of line) {
    const off = Math.abs(x - right);
    if (off >= MARKER_HALF) continue;
    const half = Math.sqrt(MARKER_HALF ** 2 - off ** 2);
    top = Math.min(top, y - half);
    bottom = Math.max(bottom, y + half);
  }
  if (top > bottom) throw new RangeError(`No line at ${String(right)}`);
  return [top, bottom];
}
