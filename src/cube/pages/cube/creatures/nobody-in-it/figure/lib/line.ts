import type { WithInk, WithWide } from '@/kernel/shared/typings';

import type { WithAlong } from '@/scene/shared/lib/plane';

import {
  cross,
  dot,
  type Located,
  minus,
  plus,
  type Quad,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

/** What a pen's line is once it is off the paper: half as `wide`, it `bulges` so far off it, and is of one colour `onTop` and of another, `shaded`, down its sides. */
export type PenNib = WithWide & {
  bulges: number;
  onTop: number;
  shaded: number;
};

/** A point a line goes through, what it lies on being square to the way it `lifts` off that, and how far along it that is, 0 to 1. */
export type Joint = Located & WithAlong & { lifts: Vec3 };

/** One flat stretch of a line, and how far along it each corner is. */
export type Strip = WithInk & {
  corners: Quad['corners'];
  along: readonly [number, number, number, number];
};

/** A line turning back on itself by more than this, as a cosine, ends there, and another begins. */
const TURNS_BACK = -0.25;

/** How far past its end a line comes to its tip, and how wide that is, in halves of its width. */
const TIP = { past: 0.85, wide: 0.6 };

const wayFrom = (from: Joint, to: Joint): Vec3 => unit(minus(to.at, from.at));

/** `joints` cut wherever the line turns back. */
function unbroken(joints: readonly Joint[]): Joint[][] {
  const runs: Joint[][] = [];
  let run: Joint[] = [];
  for (const [nth, joint] of joints.entries()) {
    run.push(joint);
    const [before, after] = [joints[nth - 1], joints[nth + 1]];
    if (before === undefined || after === undefined) continue;
    if (dot(wayFrom(before, joint), wayFrom(joint, after)) < TURNS_BACK) {
      runs.push(run);
      run = [joint];
    }
  }
  return [...runs, run];
}

/** The line's outline at a joint: its front's right and left, then its back's left and right, as it goes. */
type Outline = readonly [Vec3, Vec3, Vec3, Vec3];

function outlined(
  { at, lifts }: Joint,
  way: Vec3,
  { wide, bulges }: PenNib,
  isTip: boolean,
): Outline {
  const side = unit(cross(lifts, way));
  const [front, rim] = isTip
    ? [wide * TIP.wide, wide * TIP.wide]
    : [wide * 0.72, wide];
  const over = plus(at, times(lifts, isTip ? 0 : bulges));
  return [
    minus(over, times(side, front)),
    plus(over, times(side, front)),
    plus(at, times(side, rim)),
    minus(at, times(side, rim)),
  ];
}

function runOf(run: readonly Joint[], nib: PenNib): Strip[] {
  const [first, second] = run;
  const [last, beforeLast] = [run.at(-1), run.at(-2)];
  if (!first || !second || !last || !beforeLast) return [];
  const tip = (end: Joint, way: Vec3) => ({
    ...end,
    at: plus(end.at, times(way, nib.wide * TIP.past)),
  });
  const [starts, ends] = [wayFrom(second, first), wayFrom(beforeLast, last)];
  const outlines: Array<readonly [Outline, number]> = [
    [outlined(tip(first, starts), times(starts, -1), nib, true), first.along],
    ...run.map((joint, nth) => {
      const [before, after] = [run[nth - 1], run[nth + 1]];
      const into = before === undefined ? null : wayFrom(before, joint);
      const on = after === undefined ? null : wayFrom(joint, after);
      const way = unit(plus(into ?? on ?? ends, on ?? into ?? ends));
      return [outlined(joint, way, nib, false), joint.along] as const;
    }),
    [outlined(tip(last, ends), ends, nib, true), last.along],
  ];
  return outlines.slice(1).flatMap(([to, until], nth) => {
    const [from, since] = outlines[nth] ?? [to, until];
    const along = [since, until, until, since] as const;
    const strip = (a: number, b: number, ink: number): Strip[] => {
      const corners = [from[a], to[a], to[b], from[b]];
      const [p, q, r, s] = corners;
      return p && q && r && s ? [{ corners: [p, q, r, s], along, ink }] : [];
    };
    return [
      ...strip(0, 1, nib.onTop),
      ...strip(1, 2, nib.shaded),
      ...strip(2, 3, nib.shaded),
      ...strip(3, 0, nib.shaded),
    ];
  });
}

/** A pen's line through `joints`, as thick as its ink: flat in front, its edges sloping back. */
export const lineOf = (joints: readonly Joint[], nib: PenNib): Strip[] =>
  unbroken(joints).flatMap((run) => runOf(run, nib));
