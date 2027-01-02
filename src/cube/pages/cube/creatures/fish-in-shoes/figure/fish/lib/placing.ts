import { clamp, lerp, smoothstep } from '@/scene/shared/lib/ease';

import {
  type Heading,
  type Located,
  minus,
  plus,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import { GROUND, LEGS_ROOT, type Placing } from '../../drawing';
import { type Leg, SHOES } from '../../shoe';
import type { Stance } from './stance';

/** What of a room's side one of the sheet's units is, once it is out of its paper: a good metre from nose to tail. */
export const FISH_PER_UNIT = 1 / 2400;

/** How high its hips are as it stands, in the sheet's units. */
export const HIPS_HIGH = GROUND - LEGS_ROOT[1];

/** What one of the sheet's units is in the room, in its sides. */
export type WithPerUnit = { perUnit: number };

/** A place in the room, and which way whatever is there points. */
type Pointed = Located & Heading;

/** The floor under its hips, which way it goes, and how big it is. */
export type Stands = Pointed & WithPerUnit;

/** Where its back is cut to bend, in the sheet's units from its hips, ahead being more. */
const SPINE = { tail: -350, nose: 225, apart: 15 };
/** How far along its tail a wave is once round, over 2π, and how much of it there is ahead of its hips. */
const WAVE = { long: 75, ahead: 0.12 };

/** A cut of its back: where that is, from the hips, and the ways up and to its right there. */
type Vertebra = Located & Record<'up' | 'right', Vec3>;

/** Its back as it bends: told from the tail on, ahead, up and to its right of its hips. */
function spineOf({ spine, swims }: Stance, phase: number): Vertebra[] {
  const [turned, bent, raised] = spine;
  const [swing] = swims;
  const waysAt = (s: number) => {
    const back = clamp(-s / 347, 0, 1);
    const wave =
      swing *
      lerp(WAVE.ahead, 1, back ** 1.2) *
      Math.sin(phase + s / WAVE.long);
    const side =
      turned * smoothstep(-20, 190, s) -
      bent * smoothstep(0.02, 0.9, back) +
      wave;
    const lift = -raised * smoothstep(0.02, 0.8, back);
    const [cos, sin] = [Math.cos(side), Math.sin(side)];
    const [flat, high] = [Math.cos(lift), Math.sin(lift)];
    return {
      along: [cos * flat, high, sin * flat] as const satisfies Vec3,
      up: [-cos * high, flat, -sin * high] as const satisfies Vec3,
      right: [-sin, 0, cos] as const satisfies Vec3,
    };
  };
  const { tail, nose, apart } = SPINE;
  const made: Vertebra[] = [];
  const grow = (until: number): void => {
    const way = Math.sign(until);
    let at: Vec3 = [0, 0, 0];
    for (let s = 0; way * s <= way * until; s += way * apart) {
      const { up, right } = waysAt(s);
      const cut = { at, up, right };
      if (way < 0) made.unshift(cut);
      else if (s !== 0) made.push(cut);
      at = plus(at, times(waysAt(s + (way * apart) / 2).along, way * apart));
    }
  };
  grow(tail);
  grow(nose);
  return made;
}

/** `moved`, which keeps straight what is straight, told by where it has four points of the drawing: a fish is some thousands of them in every frame. */
function straight(moved: Placing): Placing {
  const from = moved([0, 0, 0]);
  const [x, y, z] = [
    minus(moved([1, 0, 0]), from),
    minus(moved([0, 1, 0]), from),
    minus(moved([0, 0, 1]), from),
  ];
  return ([a, b, c]) => [
    from[0] + a * x[0] + b * y[0] + c * z[0],
    from[1] + a * x[1] + b * y[1] + c * z[1],
    from[2] + a * x[2] + b * y[2] + c * z[2],
  ];
}

/** Where the drawing of its body is in the room, as it `stands` there and holds itself, its tail so far into its swing. */
export function bodyPlacing(
  { at, yaw, perUnit: size }: Stands,
  stance: Stance,
  phase = 0,
): Placing {
  const cuts = spineOf(stance, phase);
  const [bowed, rocked, twisted] = stance.lean;
  const [forth, raised, aside] = stance.hips;
  const turned = heading(yaw);
  const twist = heading(twisted);
  const [cosBow, sinBow] = [Math.cos(bowed), Math.sin(bowed)];
  const [cosRock, sinRock] = [Math.cos(rocked), Math.sin(rocked)];
  /** A point so far ahead, up and to its right of its hips as its back has it. */
  const held = straight(([x, y, z]) => {
    const [ahead, up] = [x * cosBow + y * sinBow, y * cosBow - x * sinBow];
    const leant: Vec3 = [
      ahead,
      up * cosRock - z * sinRock,
      z * cosRock + up * sinRock,
    ];
    return plus(
      at,
      turned(
        times(plus(twist(leant), [forth, HIPS_HIGH + raised, aside]), size),
      ),
    );
  });
  return ([right, down, across]) => {
    const s =
      (LEGS_ROOT[0] - right - SPINE.tail + (SPINE.tail % SPINE.apart)) /
      SPINE.apart;
    const from = clamp(Math.floor(s), 0, cuts.length - 2);
    const [a, b] = [cuts[from], cuts[from + 1]];
    if (a === undefined || b === undefined) throw new Error('No back to it');
    const share = clamp(s - from, 0, 1);
    const high = LEGS_ROOT[1] - down;
    const on = (axis: 0 | 1 | 2): number =>
      lerp(a.at[axis], b.at[axis], share) +
      high * lerp(a.up[axis], b.up[axis], share) +
      across * lerp(a.right[axis], b.right[axis], share);
    return held([on(0), on(1), on(2)]);
  };
}

/** Where a foot is, which is what is right under its ankle as it is flat on the ground, and how it is held. */
export type Foot = Pointed & {
  /** How far it is tipped over its toe, or under 0 back on its heel, in radians. */
  tips: number;
  /** How far it is turned toe down about its ankle besides, which is how one off the ground is. */
  hangs: number;
};

/** How high in its shoe an ankle is, in the sheet's units. */
const ANKLE_HIGH = 28;

/** The ways ahead and up of a foot turned toe down by so much, about a point so far ahead and up. */
const nodded = (by: number, [over, high]: readonly [number, number]) => {
  const [cos, sin] = [Math.cos(by), Math.sin(by)];
  return ([x, y]: readonly [number, number]) =>
    [
      over + (x - over) * cos + (y - high) * sin,
      high + (y - high) * cos - (x - over) * sin,
    ] as const;
};

/** Where the drawing of a leg's shoe is in the room, or the bare foot in its stead. */
export function footPlacing(
  leg: Leg,
  { at, yaw, tips, hangs }: Foot,
  size: number,
): Placing {
  const { ankle, ball, heel } = SHOES[leg];
  const turned = heading(yaw);
  const tipped = nodded(tips, [ankle - (tips > 0 ? ball : heel), 0]);
  const hung = nodded(hangs, [0, ANKLE_HIGH]);
  return straight(([right, down, aside]) => {
    const [ahead, up] = tipped(hung([ankle - right, GROUND - down]));
    return plus(at, turned(times([ahead, up, aside], size)));
  });
}

/** What of the drawing of a leg's shoe is at a `point` of the room, where that is flat on the ground. */
export function onShoe(
  leg: Leg,
  { at, yaw }: Foot,
  size: number,
  point: Vec3,
): Vec3 {
  const [ahead, up, aside] = times(heading(-yaw)(minus(point, at)), 1 / size);
  return [SHOES[leg].ankle - ahead, GROUND - up, aside];
}

/** Where a leg of it starts, on the drawing, and where in a shoe its ankle is. */
const ROOTS: Record<Leg, Vec3> = {
  front: [250, 646, -17],
  back: [268, 646, 17],
};
export const rootOf = (leg: Leg): Vec3 => ROOTS[leg];
/** The corner of its mouth a lace is held by. */
export const MOUTH_CORNER: Vec3 = [112, 606, -50];
export const ankleDrawn = (leg: Leg): Vec3 => [
  SHOES[leg].ankle,
  GROUND - ANKLE_HIGH,
  0,
];
