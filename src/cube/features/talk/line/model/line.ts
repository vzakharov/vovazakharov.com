import type { Turned } from '@/kernel/shared/typings';

import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import type { Spot } from './page';
import { EM } from './shape';

/** A place on a line of writing, and how the line runs there, in radians: at 0, its signs' tops are up. */
type Place = Turned & { point: Spot };

/** What signs are written along, from the pen on, its lengths in heads. */
export type Line = {
  /** The place `s` past the pen. */
  at: (s: number) => Place;
  /** How large an em is there. */
  emAt: (s: number) => number;
  /** How far past the pen the line holds its signs: beyond, they come apart. */
  runsTo: number;
  /** Which way what is let go of at a spot drifts, a way of length 1. */
  away: (spot: Spot) => Spot;
};

/** A sign swells as it leaves the pen. */
const emAt = (s: number): number => EM * lerp(0.3, 1, smooth(s / 0.26));

/** A line running straight to the left, `long` heads of it before it comes apart. */
export const straight = (long: number): Line => ({
  at: (s) => ({ point: [-s, 0], turn: 0 }),
  emAt,
  runsTo: long,
  away: () => [-1, 0],
});

/** The full bubble, in heads, from its middle. */
export const BUBBLE = { wide: 1.65, tall: 0.93 } as const;

/** How square an oval a bubble is: the power its circle's sides are raised to. */
const SQUARED = 0.8;

const boxedOut = (side: number): number =>
  Math.sign(side) * Math.abs(side) ** SQUARED;

/** The point of the full bubble's rim at `angle`, clockwise from its right. */
export const bubbleRimAt = (angle: number): Spot => [
  (BUBBLE.wide / 2) * boxedOut(Math.cos(angle)),
  (BUBBLE.tall / 2) * boxedOut(Math.sin(angle)),
];

/** The angle at which the rim's lower half is at `x`. */
export const rimUnder = (x: number): number => {
  const side = (2 * x) / BUBBLE.wide;
  return Math.acos(Math.sign(side) * Math.abs(side) ** (1 / SQUARED));
};

const TAU = 2 * Math.PI;

/** How far round the line goes inside the bubble, in radians, and where on the clock it begins. */
const ROUND = 1.73 * TAU;
const BEGINS = ROUND + 0.1;

/** How far towards the rim the line's last turn is, and where the pen stands, of the way there. */
export const LAST_TURN = 0.8;
const PEN = 0.24;

/** How far from the rim the line is clear of it: half a sign's height, in heads. */
const CLEAR = 0.1;

/** How finely the spiral is looked up. */
const CUTS = 4000;

/** How far out the line is once it has gone `turn` radians round, the rim being 1. */
function outAt(turn: number): number {
  const past = Math.max(0, turn - ROUND);
  return (
    LAST_TURN * lerp(PEN, 1, Math.min(turn, ROUND) / ROUND) +
    0.05 * past +
    0.4 * past ** 2
  );
}

function spotAt(turn: number): Spot {
  const [a, b] = [BUBBLE.wide / 2, BUBBLE.tall / 2];
  const out = outAt(turn);
  // Round about the pen, where a line bent as the bubble is would be too tight to write on.
  const across = lerp(
    b * 1.15,
    a,
    smooth((out - LAST_TURN * PEN) / (LAST_TURN * 0.62)),
  );
  const angle = BEGINS - turn;
  return [across * out * Math.cos(angle), b * out * Math.sin(angle)];
}

/** How far round the line has gone by its cut `i`. */
const turnOf = (i: number): number => (i / CUTS) * (ROUND + 2);

/** The line in the bubble: a spiral from its middle, leaving over its top. */
export type Spiral = Line & {
  /** How far out the line is `s` along, the rim being 1. */
  outTo: (s: number) => number;
};

function unwound(): Spiral {
  const spots: Spot[] = [];
  /** How long the line is up to each of them. */
  const longs: number[] = [];
  const rim = Array.from({ length: 360 }, (_, i) =>
    bubbleRimAt((i / 360) * TAU),
  );
  let long = 0;
  let left: number | null = null;
  for (let i = 0; i <= CUTS; i += 1) {
    const [x, y] = spotAt(turnOf(i));
    const [px, py] = spots.at(-1) ?? [x, y];
    long += Math.hypot(x - px, y - py);
    spots.push([x, y]);
    longs.push(long);
    if (left === null && outAt(turnOf(i)) > 1) {
      const off = Math.min(
        ...rim.map(([rx, ry]) => Math.hypot(rx - x, ry - y)),
      );
      if (off > CLEAR) left = long;
    }
  }
  /** The step `s` is past, and how far past it. */
  const stepAt = (s: number): { step: number; share: number } => {
    let [low, high] = [0, CUTS - 1];
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if ((longs[middle] ?? 0) <= s) low = middle;
      else high = middle - 1;
    }
    const [from = 0, to = 0] = longs.slice(low, low + 2);
    return { step: low, share: clamp01((s - from) / (to - from)) };
  };
  return {
    at: (s) => {
      const { step, share } = stepAt(s);
      const [[ax, ay], [bx, by]] = [
        spots[step] ?? [0, 0],
        spots[step + 1] ?? [0, 0],
      ];
      return {
        point: [lerp(ax, bx, share), lerp(ay, by, share)],
        turn: Math.atan2(ay - by, ax - bx),
      };
    },
    emAt,
    runsTo: left ?? long,
    away: ([x, y]) => {
      const off = Math.hypot(x, y * 1.7);
      return off === 0 ? [0, -1] : [x / off, (y * 1.7) / off];
    },
    outTo: (s) => {
      const { step, share } = stepAt(s);
      return outAt(turnOf(step + share));
    },
  };
}

let spiral: Spiral | null = null;

/** The one spiral, worked out when a bubble is first drawn. */
export const spiralled = (): Spiral => (spiral ??= unwound());
