import { lerp } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';
import { about, heading, turned } from '@/cube/features/happenings';

/** A pixel of the drawing, in room sides, once what is on it stands in the room. */
export const PIXEL = 0.000_32;

/** Where each foot of either is off its place, in the drawing's pixels: `Aside` is away from the other foot. */
const LIMBS = [
  'leftAhead',
  'leftUp',
  'leftAside',
  'rightAhead',
  'rightUp',
  'rightAside',
] as const;

export type Limbs = Readonly<Record<(typeof LIMBS)[number], number>>;

/** Where a thing stands, and how it leans: `at` of the room, `up` in room sides, `yaw` as a pose's, `lean` to its left and `bow` forward, in radians. */
const STANCE = ['u', 'v', 'up', 'yaw', 'lean', 'bow'] as const;

/** A point of the floor, and the way faced there. */
export type Mark = Readonly<Record<'u' | 'v' | 'yaw', number>>;

type Tilt = Readonly<Record<'up' | 'lean' | 'bow', number>>;

type Stance = Mark & Tilt;

/**
 * How the big one holds itself. The sleeves are turned from where they are
 * drawn, up being more, by radians; `reach` is how far they swing forward;
 * `crumple` is 1 where its trousers are a heap; `nod` drops its head.
 */
const BEARING = [
  'crumple',
  'leftSleeve',
  'rightSleeve',
  'reach',
  'nod',
] as const;

/** `dip` is how far the hip sinks, in pixels, and `sit` is 1 where it is sat down on. */
const CARRIAGE = ['dip', 'sit'] as const;

/** What stands on two feet, or on where they should be. */
type Figure = Stance & Limbs;

export type Body = Figure & Readonly<Record<(typeof BEARING)[number], number>>;
export type Feet = Figure & Readonly<Record<(typeof CARRIAGE)[number], number>>;

/** Both of them, at an instant. */
export type Pair = { body: Body; feet: Feet };

const UNMOVED: Limbs & Tilt = {
  leftAhead: 0,
  leftUp: 0,
  leftAside: 0,
  rightAhead: 0,
  rightUp: 0,
  rightAside: 0,
  up: 0,
  lean: 0,
  bow: 0,
};

/** The big one at `mark` with nothing on its mind, its raised sleeve half let down. */
export const bodyOn = (mark: Mark, held: Partial<Body> = {}): Body => ({
  ...UNMOVED,
  crumple: 0,
  leftSleeve: 0,
  rightSleeve: -0.55,
  reach: 0,
  nod: 0,
  ...mark,
  ...held,
});

/** The feet at `mark`, side by side. */
export const feetOn = (mark: Mark, held: Partial<Feet> = {}): Feet => ({
  ...UNMOVED,
  dip: 0,
  sit: 0,
  ...mark,
  ...held,
});

const TURN = 2 * Math.PI;

/** The angle `share` of the way from `a` to `b`, the shorter way round. */
export const yawBetween = (a: number, b: number, share: number): number => {
  const off = b - a;
  return a + share * (off - TURN * Math.round(off / TURN));
};

const mixed = <Part extends string>(
  parts: readonly Part[],
  a: Readonly<Record<Part, number>>,
  b: Readonly<Record<Part, number>>,
  share: number,
): Record<Part, number> => {
  const out: Record<Part, number> = { ...a };
  for (const part of parts) {
    out[part] =
      part === 'yaw'
        ? yawBetween(a[part], b[part], share)
        : lerp(a[part], b[part], share);
  }
  return out;
};

const BODY = [...STANCE, ...LIMBS, ...BEARING];
const FEET = [...STANCE, ...LIMBS, ...CARRIAGE];

export const bodyBetween = (a: Body, b: Body, share: number): Body =>
  mixed(BODY, a, b, share);
export const feetBetween = (a: Feet, b: Feet, share: number): Feet =>
  mixed(FEET, a, b, share);

/** `held` with `parts` added to its limbs. */
export const moved = <Held extends Limbs>(
  held: Held,
  parts: Partial<Limbs>,
): Held => ({
  ...held,
  ...Object.fromEntries(
    LIMBS.map((limb) => [limb, held[limb] + (parts[limb] ?? 0)]),
  ),
});

/** Where a point `[ahead, up, across]` of a figure is in the room, `across` in the drawing's way: to the right of one it faces. */
export type Placing = (at: Vec3) => Vec3;

/** How the figure in `stance` stands, a pixel of it `pixel` room sides. */
export function placing(
  { u, v, up, yaw, lean, bow }: Stance,
  pixel: number,
): Placing {
  const turn = turned(
    about([0, 0, 1], -bow),
    about([1, 0, 0], -lean),
    heading(yaw),
  );
  const [x, y, z] = [
    turn([pixel, 0, 0]),
    turn([0, pixel, 0]),
    turn([0, 0, -pixel]),
  ];
  return ([ahead, high, across]) => [
    u + ahead * x[0] + high * y[0] + across * z[0],
    up + ahead * x[1] + high * y[1] + across * z[1],
    v + ahead * x[2] + high * y[2] + across * z[2],
  ];
}
