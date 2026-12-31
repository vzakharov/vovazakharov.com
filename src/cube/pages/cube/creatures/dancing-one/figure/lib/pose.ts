import { lerp } from '@/scene/shared/lib/ease';
import { mixing } from '@/scene/shared/lib/mixing';

import { yawBetween } from '@/cube/shared/lib/turn';
import { blended, type Vec3 } from '@/cube/entities/world';
import { about, heading, turned } from '@/cube/features/happenings';

/** A pixel of the drawing, in room sides, once what is on it stands in the room. */
export const PIXEL = 0.000_32;

export type Side = 'left' | 'right';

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

/** Where a thing stands, and how it leans: `u`, `v` and `up` in room sides, `yaw` as a pose's, `lean` to its left and `bow` forward, in radians. */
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

const ON_FEET = [...STANCE, ...LIMBS];
const bodyMixed = mixing([...ON_FEET, ...BEARING], lerp);
const feetMixed = mixing([...ON_FEET, ...CARRIAGE], lerp);

export const bodyBetween = (a: Body, b: Body, share: number): Body => ({
  ...bodyMixed(a, b, share),
  yaw: yawBetween(a.yaw, b.yaw, share),
});
export const feetBetween = (a: Feet, b: Feet, share: number): Feet => ({
  ...feetMixed(a, b, share),
  yaw: yawBetween(a.yaw, b.yaw, share),
});

/** `held` with `parts` added to it, each to its own. */
export const moved = <Shape extends Readonly<Record<string, number>>>(
  held: Shape,
  parts: NoInfer<Partial<Shape>>,
): Shape => ({
  ...held,
  ...Object.fromEntries(
    Object.entries(parts).map(([part, by]) => [
      part,
      (held[part] ?? 0) + (by ?? 0),
    ]),
  ),
});

/** `limbs`, each `by` times as far off its place. */
export const strided = (limbs: Partial<Limbs>, by: number): Partial<Limbs> =>
  Object.fromEntries(
    Object.entries(limbs).map(([limb, off]) => [limb, by * off]),
  );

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

/** How big a figure is: a pixel of it so many room sides. */
export type Scaled = { pixel: number };

/** Told how a figure holds itself. */
export type Held<Shape> = { held: Shape };

/** A figure as it was drawn, and how much of the way from there to where it is by now each part has come. */
type Drawn<Shape, Part> = Scaled &
  Held<Shape> & { comeOf: (part: Part) => number };

/** How big a figure is, and how thick each part of it: 1 as it stands in the room, near 0 a line on a sheet, null while it is still that. */
export type Grown<Shape, Part> = Scaled & {
  thickOf: (part: Part) => number | null;
  drawn?: Drawn<Shape, Part>;
};

/** Where a part's points are on their way off a sheet, from where it `lies` to where it `stands`. */
export function onItsWay(
  stands: Placing,
  lies: Placing,
  come: number,
): Placing {
  if (come >= 1) return stands;
  return (point) => blended(lies(point), stands(point), come);
}
