import { pick } from '@/kernel/shared/lib/collections';
import type { Timed } from '@/kernel/shared/typings';

import {
  clamp,
  clamp01,
  lerp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';

import { shortTurn } from '@/cube/shared/lib/turn';
import { blended, plus, type Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import type { Standing } from '../../../roam';
import {
  FISH_PER_UNIT,
  type Foot,
  type Gesture,
  gestured,
  HIPS_HIGH,
  type Leg,
  type Stance,
  swayed,
  upAndBack,
} from '../../figure';
import { FLOOD_BRIM, floodAt, FLOODS, type Swim } from '../../night';
import { type Being, soleAt } from './being';
import { AT_BOW, atBow, footOn, PUT_AHEAD } from './bows';
import { TOE_TRIES, trying } from './dip';

/** What it has of a flood besides where it stands: how long that is, in seconds, and the swim in it. */
export type Flooding = Timed & { swim: Swim };

/** The seconds at which it knows that the air will do, its bare foot is down, its other bow is open, and that foot is out of its shoe too. */
export const UNDRESSES = {
  knows: TOE_TRIES.tried,
  down: 15.4,
  opens: 16,
  out: 21.2,
};
/** Seconds before the end at which either foot is back in its shoe, either bow is being tied, and it has its feet under it. */
export const DRESSES = {
  front: 21,
  back: 18.6,
  ties: 17.6,
  tiesBack: 11.8,
  feet: 5,
};

/** Where a bare foot of it stands, behind the shoes. */
const BARE: Record<Leg, Vec3> = { front: [-16, 0, -10], back: [-20, 0, 10] };
const IN_SHOE: Vec3 = [PUT_AHEAD, 0, 0];

const GLAD: Gesture = { mouth: [1, 0, 0.1], eyes: [1.08, 0.2, 0.6] };
const EYEING_SHOES: Gesture = {
  lean: [0.3, 0, 0],
  spine: [0.05, 0, 0.1],
  eyes: [0.95, 0.7, -0.8],
};
const SORRY: Gesture = {
  lean: [0.14, 0, 0],
  spine: [0, 0, -0.18],
  eyes: [0.66, 0.2, -0.8],
  mouth: [0, 0, 0],
};

/** How fast its tail goes as it stands in the water, in radians a second. */
const BEATS = 3.2;

/** How its back, its fin and its face are as it swims. */
function swimming(
  { at }: Swim,
  t: number,
): { stance: Stance; phase: number; yaw: number } {
  const { yaw, bowed, rocked, swum } = at(t);
  const turns = (by: number): number => shortTurn(at(t + by).yaw - yaw);
  const pushes = Math.sin(0.9 * t);
  return {
    yaw,
    phase: BEATS * (FLOODS.swims + t) + 34 * swum,
    stance: {
      hips: [0, 0, 0],
      lean: [bowed, rocked, 0],
      spine: [clamp(turns(0.7), -0.4, 0.4), clamp(-turns(-0.9), -0.9, 0.9), 0],
      swims: [0.34 + 0.1 * pushes, 0.3 + 0.2 * pushes, 0.5 * Math.sin(1.1 * t)],
      eyes: [1.05, 0.5 * Math.sin(0.37 * t), 0.5 * Math.sin(0.53 * t)],
      mouth: [
        1,
        0.22 + 0.22 * Math.sin(1.7 * t),
        0.35 + 0.35 * Math.sin(2.3 * t),
      ],
    },
  };
}

/** Where a foot of it trails as it swims, from under its hips, in the sheet's units, and how far its toe is down. */
function trailing(leg: Leg, t: number, rocked: number) {
  const own = leg === 'front' ? 0 : Math.PI;
  const kicks = Math.sin(3.1 * t + own);
  const side = leg === 'front' ? -16 : 16;
  const [ahead, up] = [-118 + 16 * kicks, -96 + 22 * kicks];
  const [cos, sin] = [Math.cos(rocked), Math.sin(rocked)];
  return {
    off: [ahead, up * cos - side * sin, side * cos + up * sin] as const,
    hangs: 2.05 + 0.35 * Math.sin(3.1 * t + own - 0.9),
  };
}

/** `being`, which stands at `at`, as far off the floor as it is `t` seconds into its swim. */
function afloat(
  being: Being,
  at: Standing,
  { swim, seconds: lasts }: Flooding,
  t: number,
): Being {
  const rises = smoothstep(0, 7, t) * smoothstep(0, 7, lasts - t);
  const swum = swim.at(t);
  const { stance, phase, yaw } = swimming(swim, t);
  const size = FISH_PER_UNIT;
  const hips = lerp(HIPS_HIGH * size, swum.up, rises);
  const under: Vec3 = [swum.u, hips, swum.v];
  const lagging = heading(swim.at(Math.max(0, t - 0.5)).yaw);
  const foot = (leg: Leg): Foot => {
    const stood = soleAt(at, leg, BARE[leg]);
    const { off, hangs } = trailing(leg, t, stance.lean[1]);
    const trails = plus(
      under,
      lagging([off[0] * size, off[1] * size, off[2] * size]),
    );
    const share = smooth(clamp01(1.6 * rises));
    return {
      at: blended(stood.at, trails, share),
      yaw: stood.yaw + shortTurn(yaw - stood.yaw) * share,
      tips: 0,
      hangs: hangs * share,
    };
  };
  return {
    ...being,
    stands: {
      at: [swum.u, hips - HIPS_HIGH * size, swum.v],
      yaw,
      perUnit: size,
    },
    holds: gestured(being.holds, [rises, stance]),
    wags: phase,
    knees: lerp(being.knees, 22, rises),
    feet: { front: foot('front'), back: foot('back') },
  };
}

/** Out of its one shoe and then the other, as far as standing barefoot behind both. */
function undressing(being: Being, at: Standing, t: number): Being {
  const { knows, down, opens, out } = UNDRESSES;
  if (t < knows) return trying(being, at, t);
  const tried = trying(being, at, t);
  const beams = smoothstep(knows, knows + 1, t);
  const calms = smoothstep(knows + 1, down, t);
  const nods = upAndBack(t, knows, down, 0.5) * Math.sin(9 * (t - knows));
  const before = {
    ...being,
    stance: swayed(gestured(tried.holds, [calms, being.holds], [beams, GLAD]), {
      lean: [0.07 * nods, 0, 0],
    }),
    ...pick(tried, 'shoes'),
  };
  const undone = atBow(before, 'back', { opens, ties: Infinity }, t);
  const shoe = soleAt(at, 'back', IN_SHOE);
  const landing = footOn(
    at,
    'front',
    [
      [knows + 0.9, [150, 92, -34], -0.35],
      [down - 0.5, [20, 60, -24], 0.2],
      [down, BARE.front],
    ],
    t,
  );
  return {
    ...undone,
    feet: {
      front: t < knows + 0.9 ? tried.feet.front : landing,
      back: footOn(
        at,
        'back',
        [
          [down, [0, 0, 0]],
          [down + 0.9, IN_SHOE],
          [out, IN_SHOE],
          [out + 0.6, [PUT_AHEAD - 20, 74, 4], 0.5],
          [out + 1.5, BARE.back],
        ],
        t,
      ),
    },
    left: { front: soleAt(at, 'front', IN_SHOE), back: t < out ? null : shoe },
    toes: lerp(tried.toes, 0.25, calms),
  };
}

/** Standing barefoot behind its shoes, looking at what comes out of them and treading in that. */
function paddling(being: Being, at: Standing, t: number, level: number): Being {
  const treads = upAndBack(t, 28, FLOODS.swims, 2);
  const beat = Math.sin(2.6 * t);
  const wet = smoothstep(0.1, 0.24, level);
  const lifted = (leg: Leg, share: number): Foot => {
    const [ahead, , aside] = BARE[leg];
    const up = 34 * treads * Math.max(0, share);
    return { ...soleAt(at, leg, [ahead, up, aside]), hangs: 0.012 * up };
  };
  const eyes = upAndBack(t, UNDRESSES.out + 1, 38, 1.5);
  return {
    ...being,
    holds: swayed(
      gestured(being.holds, [eyes, EYEING_SHOES], [1, { mouth: [1, 0, 0.1] }]),
      {
        hips: [0, 8 * treads * Math.abs(beat), 5 * treads * beat],
        lean: [0, 0.06 * treads * beat, 0],
        swims: [0.25 * wet, 0, 0],
      },
    ),
    wags: BEATS * t,
    feet: { front: lifted('front', beat), back: lifted('back', -beat) },
    toes: 0.25 + 0.5 * treads,
  };
}

/** Into its shoes again, `left` seconds before it goes on. */
function dressing(being: Being, at: Standing, t: number, left: number): Being {
  const { front, back, ties, tiesBack, feet } = DRESSES;
  const into = (leg: Leg, by: number, home: number): Foot => {
    const [ahead, , aside] = BARE[leg];
    return footOn(
      at,
      leg,
      [
        [-by - 1.9, BARE[leg]],
        [-by - 0.9, [(ahead + PUT_AHEAD) / 2, 78, aside / 2], 0.5],
        [-by, IN_SHOE],
        [-home - 1.3, IN_SHOE],
        [-home, [0, 0, 0]],
      ],
      -left,
    );
  };
  const glum = smoothstep(-50, -38, -left);
  const sorry = glum * (1 - smoothstep(-5, -2, -left));
  const gasps = upAndBack(-left, -32, -24, 1.5);
  const stood = {
    ...being,
    stance: swayed(
      gestured(being.holds, [1 - glum, pick(GLAD, 'mouth')], [sorry, SORRY]),
      {
        mouth: [0, 0.4 * gasps * (1 + Math.sin(4.2 * t)), 0.5 * gasps],
        eyes: [0, 0, 0.5 * upAndBack(-left, -46, -34, 2)],
      },
    ),
    feet: {
      front: into('front', front, feet + 1.4),
      back: into('back', back, feet),
    },
    left: {
      front: left > front ? soleAt(at, 'front', IN_SHOE) : null,
      back: left > back ? soleAt(at, 'back', IN_SHOE) : null,
    },
    toes: 0.15,
  };
  const isBack = left < tiesBack + 0.01;
  const tied = atBow(
    stood,
    'front',
    { opens: -Infinity, ties: -ties },
    isBack ? -ties + AT_BOW : -left,
  );
  return atBow(
    tied,
    'back',
    { opens: -Infinity, ties: -tiesBack },
    isBack ? -left : -tiesBack,
  );
}

/** A room whose air will do: out of both its shoes, and the water out of them after it, to the height of its swim; and then all of that back in. */
export function flood(
  being: Being,
  at: Standing,
  t: number,
  { seconds: lasts, swim }: Flooding,
): Being {
  const { swims, back } = FLOODS;
  const { out, level, spread } = floodAt(t, lasts);
  const left = lasts - t;
  const now = (): Being => {
    if (t < UNDRESSES.out + 1.5) return undressing(being, at, t);
    const barefoot: Being = {
      ...being,
      left: {
        front: soleAt(at, 'front', IN_SHOE),
        back: soleAt(at, 'back', IN_SHOE),
      },
      feet: {
        front: soleAt(at, 'front', BARE.front),
        back: soleAt(at, 'back', BARE.back),
      },
      shoes: {
        front: { ...being.shoes.front, tied: 0 },
        back: { ...being.shoes.back, tied: 0 },
      },
      toes: 0.25,
    };
    if (left <= back) return dressing(barefoot, at, t, left);
    if (t < swims) return paddling(barefoot, at, t, level);
    const off = t - swims;
    const swum = { swim, seconds: lasts - swims - back };
    const calm = 1 - smoothstep(4, 9, off);
    const waiting = paddling(barefoot, at, swims, level * calm);
    return afloat(waiting, at, swum, off);
  };
  const is = now();
  const water = 1 - out;
  const isFloor = spread > 0 && level < FLOOD_BRIM * 0.1;
  return {
    ...is,
    shoes: {
      front: { ...is.shoes.front, filledUp: water },
      back: { ...is.shoes.back, filledUp: water },
    },
    pool: isFloor
      ? { ahead: PUT_AHEAD + 30, right: 0, wide: 190 * Math.sqrt(spread) }
      : null,
  };
}
