import {
  clamp01,
  lerp,
  ramp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';

import {
  blended,
  minus,
  plus,
  SHEET_SIZE,
  times,
  type Vec3,
} from '@/cube/entities/world';
import type { Climbing } from '@/cube/features/creatures';
import type { Fitted } from '@/cube/features/decor';
import { heading } from '@/cube/features/happenings';

import { facingYaw, type Spot } from '../../../roam';
import type { OnSheet } from '../../../scene';
import { idling } from '../../acts';
import {
  amid,
  AS_DRAWN,
  type Gesture,
  gestured,
  NECK,
  type Part,
  PAW_ROOT,
  PAW_UP,
  PER_PIXEL,
  type Placing,
  type Stance,
} from '../../figure';
import { type Being, stepping, waddled } from './being';

/** A pixel of the drawing on its paper, in room sides. */
const ON_PAPER = SHEET_SIZE.long / 1600;
/** The sheet's middle, from the soles and from the mug's own middle, as it was drawn on it. */
const SHEET_MIDDLE = { up: 745, right: -80 };

/** How far off its wall what has just left the paper is, and how much of its depth it has: enough for one line to be before another. */
const JUST_OFF = 0.002;
const FLAT = 0.05;

/** Seconds a part takes to be as thick as it is. */
const THICKENS = 2.5;

/** The lines of the drawing each part is, the neck being on none. */
const LINES = {
  head: 'head',
  paw: 'arm',
  mug: 'mug',
  handle: 'handle',
  legs: 'feet',
} as const satisfies Partial<Record<Part, string>>;

/** The seconds at which it has hold of the sheet's edge, hauls at it, swells, drops onto the pan, turns there, leaps down and walks out. */
const HOLDS = { from: 10.9, to: 21.5 };
const HAULS = [15, 17.5, 20] as const;
const SWELLS = { from: 21, to: 26.4 };
const DROPS = { from: 26.6, to: 27 };
const TURNS = { from: 27.5, to: 30.5 };
const LEAPS = { from: 31.4, to: 32.2 };
const WALKS_OUT = 33;

/** What is heard of it, by when. */
export const CLIMB_SOUNDS = [
  ['scrape', 0.9, 0.35],
  ['pop', 2.5, 0.5],
  ['mew', 6.7, 0.55],
  ['pop', 10.5, 0.35],
  ['scrape', 15, 0.4],
  ['scrape', 17.5, 0.45],
  ['rustle', 19, 0.6],
  ['scrape', 20, 0.5],
  ['mew', 23.4, 0.6],
  ['pop', 26.6, 0.7],
  ['thud', 27, 0.6],
  ['thud', 32.2, 0.4],
  ['scrape', 36, 0.2],
] as const;

/** Out of its paper and its stall: the sheet's spot, the pan under it, and where that leaves it. */
export type WayOut = OnSheet & { pan: Fitted['pan']; ends: Spot };

/** The drawing's pixels as they are placed: `about` `sits` at a point, each so big, and only so far `swelled` to their depth. */
type Frame = { about: Vec3; sits: Vec3; big: number; swelled: number };

/** How hard it hauls at the sheet, 0 to 1. */
const haulingAt = (t: number): number =>
  HAULS.reduce((sum, at) => sum + amid(t, at - 0.3, at + 0.9, 0.35), 0);

const looking = (t: number): number =>
  0.7 * amid(t, 6.7, 9, 0.5) - 0.7 * amid(t, 4.1, 6.5, 0.5);

const PEERING: Gesture = { ears: [0.9, 0.7, 0], eyes: [1.3, 0, 0.2] };
const STRAINING: Gesture = {
  nod: [-0.3, 0, 0],
  ears: [-0.6, -0.4, 0],
  eyes: [0.08, 0, 0],
};
/** The paw round the sheet's edge, which is on that side of the drawing. */
const HOLDING_THE_SHEET: Gesture = {
  bend: [120, 640, 400],
  paw: [40, 700, 470],
};

/** How it holds itself `t` seconds into the climb, `since` dusk: as drawn, then as whoever wakes up in a drawing. */
function posed(t: number, since: number): Stance {
  const look = looking(t);
  return gestured(
    AS_DRAWN,
    [smoothstep(21, 26, t), idling(since, 0, 0)],
    [
      amid(t, 3.2, 10, 0.9),
      { ...PEERING, nod: [0.1, look, 0], eyes: [1.3, look, 0.2] },
    ],
    [amid(t, 9.2, 11.6, 0.7), STRAINING],
    [amid(t, HOLDS.from, HOLDS.to, 1.1), HOLDING_THE_SHEET],
    [clamp01(haulingAt(t)), STRAINING],
    [amid(t, 21.6, 26.4, 1), { eyes: [1.35, 0, 0], ears: [1, 1, 0] }],
    [amid(t, 23.5, 28, 1), { ...PAW_UP, head: [0, 60, 0], eyes: [0.6, 0, 1] }],
    // Its feet apart, on whatever there is to stand on.
    [amid(t, 23, 34, 3), { stance: [0, 0, 26] }],
    [
      Math.max(
        amid(t, 26.9, 27.6, 0.2),
        amid(t, 30.7, 31.5, 0.35),
        amid(t, 32.1, 32.9, 0.3),
      ),
      { stance: [-52, 0, 26], ears: [0.6, 0.5, 0] },
    ],
    // With its breath held, since the door was made for a drawing of nobody so wide.
    [amid(t, 28.4, 44.5), { ...PAW_UP, puff: [1, 0.78, 1], eyes: [0.2, 0, 0] }],
  );
}

/** `t` seconds into its climb out of the paper, `t` running backwards before dawn: one part of it after another, hauled out by the sheet's edge, down onto the pan, and out of the stall sideways. */
export function climbing(
  t: number,
  since: number,
  { creature }: Climbing,
  { spot, pan, ends }: WayOut,
): Being {
  const { at: sheet, facing, hungAt } = spot;
  const yaw = facingYaw(spot);
  /** A point so far out of the sheet's wall, so high, and so far to the right of whoever comes out of it. */
  const offSheet = (out: number, up: number, right: number): Vec3 => [
    sheet.u + facing.u * out - facing.v * right,
    up,
    sheet.v + facing.v * out + facing.u * right,
  ];
  /** How far something on the floor is from the sheet: out of its wall, and to the right. */
  const fromSheet = ({ u, v }: Spot['via']): [out: number, right: number] => {
    const [east, south] = [u - sheet.u, v - sheet.v];
    return [
      east * facing.u + south * facing.v,
      south * facing.u - east * facing.v,
    ];
  };
  const [endsOut] = fromSheet(ends.at);
  const [, panRight] = fromSheet(pan.at);
  const [panOut, down] = [pan.offWall, 0.213];

  const swells = smoothstep(SWELLS.from, SWELLS.to, t);
  const big = ON_PAPER * (PER_PIXEL / ON_PAPER) ** swells;
  const drops = ramp(t, DROPS.from, DROPS.to) ** 2;
  const turns = smoothstep(TURNS.from, TURNS.to, t);
  const leaps = ramp(t, LEAPS.from, LEAPS.to);
  const share = ramp(t, WALKS_OUT, creature.climbTakes);
  const [walked, pace] = [smooth(share), 4 * share * (1 - share)];
  const turn = heading(yaw + (Math.PI / 2) * turns);
  const straight = heading(yaw);

  // It swells about its middle, where it hangs, and only then drops.
  const seat = lerp(hungAt - SHEET_MIDDLE.up * big, pan.highUp, drops);
  const soles = offSheet(
    lerp(lerp(JUST_OFF, panOut, swells), down, leaps) +
      walked * (endsOut - down),
    lerp(seat, 0, leaps) + 0.17 * leaps * (1 - leaps),
    lerp(
      -SHEET_MIDDLE.right * ON_PAPER,
      panRight,
      smoothstep(SWELLS.from + 1, SWELLS.to, t),
    ) *
      (1 - leaps),
  );
  const leavesAt = (part: keyof typeof LINES): number => {
    const at = creature.leaves[LINES[part]];
    if (at === undefined) throw new Error(`No line to climb out of: ${part}`);
    return at;
  };
  const thickOf = (part: keyof typeof LINES): number => {
    const at = leavesAt(part);
    return lerp(FLAT, 1, smoothstep(at, at + THICKENS, t));
  };
  const framed =
    ({ about, sits, big: size, swelled }: Frame, turned = straight): Placing =>
    (point) => {
      const [x, y, z] = times(minus(point, about), size);
      return plus(sits, turned([x * swelled, y, z]));
    };
  const whole = (swelled: number): Placing =>
    framed({ about: [0, 0, 0], sits: soles, big, swelled }, turn);

  /** What is out before the rest of it, about its own `root`, so much bigger and so far off the sheet, until the rest has caught up. */
  const ahead = (
    part: 'head' | 'paw',
    root: Vec3,
    grown: number,
    off: number,
  ): Placing => {
    const [, y, z] = root;
    const own = framed({
      about: root,
      sits: offSheet(
        JUST_OFF + off,
        hungAt + (y - SHEET_MIDDLE.up) * ON_PAPER,
        (z - SHEET_MIDDLE.right) * ON_PAPER,
      ),
      big: ON_PAPER * grown,
      swelled: thickOf(part),
    });
    const caught = smoothstep(20.4, 24, t);
    const rest = whole(1);
    if (caught >= 1) return rest;
    return (point) => blended(own(point), rest(point), caught);
  };

  const thrust = smoothstep(3, 6.5, t);
  const head = ahead(
    'head',
    NECK,
    1 + 0.9 * smoothstep(2.6, 6, t),
    0.013 * thrust + 0.007 * haulingAt(t),
  );
  /** The cat's lower end: still flat in the paper at the mug's rim until there is a mug for it to be in. */
  const neck: Placing = (point) => {
    const [x, y, z] = point;
    const [flat, poured] = [FLAT, smoothstep(19, 21.5, t)];
    const inPaper = whole(flat)([x, Math.max(y, 800), 0.62 * z]);
    return blended(inPaper, whole(1)(point), poured);
  };
  const placings: Record<Part, () => Placing> = {
    head: () => head,
    neck: () => neck,
    paw: () => ahead('paw', PAW_ROOT, 1.25, 0.005 * smoothstep(10.5, 12.5, t)),
    mug: () => whole(thickOf('mug')),
    handle: () => whole(thickOf('handle')),
    legs: () => whole(thickOf('legs')),
  };
  const isOut = (part: Part): boolean =>
    t >= leavesAt(part === 'neck' ? 'head' : part);

  const step = (walked * (endsOut - down)) / PER_PIXEL;
  const shuffles = amid(t, TURNS.from, TURNS.to, 0.5);
  const pose = waddled(
    posed(t, since),
    step + 330 * turns,
    Math.max(pace, shuffles) * 0.4,
    0,
  );
  return {
    stands: whole(1),
    placeOf: (part) => (isOut(part) ? placings[part]() : null),
    pose,
    // It goes to its left, the handle first.
    steps:
      pace > 0
        ? stepping(step, -Math.PI / 2, pace * 0.5)
        : stepping(330 * turns, 0, shuffles * 0.12),
    brimful: 0,
    sloshing: 0,
  };
}
