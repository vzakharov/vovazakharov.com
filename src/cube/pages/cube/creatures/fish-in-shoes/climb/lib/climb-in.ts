import type { Ranged } from '@/kernel/shared/typings';

import { lerp, ramp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import type { Creature } from '@/cube/features/creatures';
import type { PinSpot } from '@/cube/features/decor';
import { heading } from '@/cube/features/happenings';

import { facingYaw } from '../../../roam';
import { PAPER_PIXEL } from '../../../scene';
import { fishAs, type Gone, trudging } from '../../acts';
import {
  bodyPlacing,
  FISH_PER_UNIT,
  type Foot,
  type Gesture,
  gestured,
  HIPS_HIGH,
  type Leg,
  type Limb,
  MOUTH_CORNER,
  type Stance,
  STANCE_DRAWN,
  swayed,
  upAndBack,
} from '../../figure';
import { leaving } from './climb-out';
import { LEAVES_STALL } from './gone';
import {
  asOnSheet,
  type Halfway,
  type Hangs,
  hungBody,
  limbTo,
  type Shod,
  shodAt,
  shodBetween,
  shodOnSheet,
} from './on-sheet';

// Every second here is so many before dawn, and a stretch goes from the more to the fewer.

/** When it is up on its legs to the height of its sheet, lets its breath out and is small again, turns its left side to the room, and lies down in its own outline. */
const RISES = { from: 34.4, to: 30 };
const DWINDLES = { from: 30.6, to: 25.4 };
const TURNS = { from: 29, to: 24.6 };
const LIES_DOWN = { from: 26.4, to: 18.4 };
/** When either shoe is wiped on the floor, and begins to be hauled up by its leg. */
const WIPES: Record<Leg, Ranged> = {
  front: { from: 17, to: 15.2 },
  back: { from: 15.2, to: 13.4 },
};
export const SHOE_HAULS: Record<Leg, number> = { back: 12.2, front: 6 };
/** In how many goes a shoe is hauled up. */
const GOES = 4;

const HIGH = 0.262;

const LOOKING_UP: Gesture = {
  lean: [-0.5, 0, 0],
  eyes: [1.1, 0.6, 1],
  mouth: [0, 0.3, 0.3],
};
const LETTING_OUT: Gesture = { mouth: [0, 0.9, 1], eyes: [0.45, 0, 0] };

/** From 0 to 1 as so many seconds before dawn go by, `from` the more `to` the fewer. */
const passing = (left: number, { from, to }: Ranged): number =>
  smoothstep(-from, -to, -left);

/** Where it hangs so many seconds before dawn. */
function hangs(spot: PinSpot, out: number, left: number): Hangs {
  const paper = asOnSheet(spot);
  const [rises, shrinks, turns, lies] = [
    passing(left, RISES),
    passing(left, DWINDLES),
    passing(left, TURNS),
    passing(left, LIES_DOWN),
  ];
  const near = passing(left, { from: 28, to: 24 });
  const sways = upAndBack(-left, -33, -19, 2) * Math.sin(2.3 * left);
  return {
    out: lerp(lerp(out, 0.045, near), paper.out, lies),
    high: lerp(lerp(HIPS_HIGH * FISH_PER_UNIT, HIGH, rises), paper.high, lies),
    aside: lerp(0, paper.aside, near) + 0.01 * sways * (1 - lies),
    turned: lerp(Math.PI, paper.turned, turns),
    perUnit:
      FISH_PER_UNIT *
      (PAPER_PIXEL / FISH_PER_UNIT) ** lerp(0.82 * shrinks, 1, lies),
    thickness: lerp(1, paper.thickness, passing(left, { from: 21, to: 18.1 })),
  };
}

function posed(stood: Stance, left: number): Stance {
  const puffs =
    passing(left, DWINDLES) * (1 - passing(left, { from: 25, to: 23.6 }));
  const wriggles = upAndBack(-left, -25.5, -18.6, 1.4);
  return swayed(
    gestured(
      stood,
      [passing(left, { from: 34, to: 30 }), STANCE_DRAWN],
      [upAndBack(-left, -LEAVES_STALL, -30.5, 1.2), LOOKING_UP],
      [puffs * (0.6 + 0.4 * Math.sin(6 * left)), LETTING_OUT],
    ),
    {
      spine: [
        0.35 * wriggles * Math.sin(3.7 * left),
        0.5 * wriggles * Math.sin(3.7 * left - 1),
        0,
      ],
      swims: [0.3 * upAndBack(-left, -33.5, -24, 1.5), 0, 0],
      lean: [0, 0.16 * wriggles * Math.sin(5.1 * left), 0],
    },
  );
}

/** A foot where it stands, wiped there. */
function wiped(foot: Foot, leg: Leg, left: number): Foot {
  const { from, to } = WIPES[leg];
  const rubs = upAndBack(-left, -from, -to, 0.3);
  const turn = heading(foot.yaw);
  const [ahead, up] = [0.016 * rubs * Math.sin(8 * left), 0.004 * rubs];
  const [u, , v] = turn([ahead, 0, 0]);
  return { ...foot, at: [foot.at[0] + u, up, foot.at[2] + v] };
}

/** A shoe so many seconds before dawn, which `stands` on the floor until it is hauled up. */
function shodBy(
  spot: PinSpot,
  leg: Leg,
  home: number,
  stands: Foot,
  left: number,
): Shod {
  const floor = shodAt(wiped(stands, leg, left));
  const hauled = ramp(-left, -SHOE_HAULS[leg], -home);
  if (hauled === 0) return floor;
  const goes = hauled * GOES;
  const nth = Math.min(Math.floor(goes), GOES - 1);
  const up = (nth + smooth(Math.min(1, 1.5 * (goes - nth)))) / GOES;
  return shodBetween(shodOnSheet(spot, leg), floor, {
    goes: 1 - smoothstep(0.55, 1, up),
    drops: 1 - up,
    grows: 1 - smoothstep(0.3, 1, up),
  });
}

/** `left` seconds before dawn, at second `now` of its night: up on its legs to the sheet, small enough for its own outline, and its shoes hauled up after it, the front one and its water last. */
export function climbingIn(
  spot: PinSpot,
  creature: Creature,
  gone: Gone,
  now: number,
  left: number,
): Halfway {
  const leaves = leaving(creature);
  const stood = trudging(gone, now);
  if (left >= LEAVES_STALL) {
    const { stands, holds: stance, wags: phase } = stood;
    const body = bodyPlacing(stands, stance, phase);
    return { fish: fishAs(stood), mouth: body(MOUTH_CORNER) };
  }
  const stance = posed(stood.holds, left);
  const { at } = stood.stands;
  const far = Math.hypot(at[0] - spot.at.u, at[2] - spot.at.v);
  const own = hangs(spot, far, left);
  const phase = -7 * left;
  const body = hungBody(spot, own, stance, phase);
  // The last of it to be flat is what it has on its back.
  const proud =
    ramp(-left, -19, -18.2) *
    (1 - passing(left, { from: leaves.crown + 0.5, to: leaves.crown }));
  const crown =
    proud === 0
      ? body
      : hungBody(
          spot,
          {
            ...own,
            out: own.out + 0.004 * proud,
            thickness: lerp(own.thickness, 1, proud),
          },
          swayed(stance, { swims: [0, 0, 0.8 * proud * Math.sin(17 * left)] }),
          phase,
        );
  const limb = (leg: Leg): Limb | null => {
    if (left < leaves[leg]) return null;
    const shod = shodBy(spot, leg, leaves[leg], stood.feet[leg], left);
    const swings = ramp(-left, -SHOE_HAULS[leg], -SHOE_HAULS[leg] + 1);
    return limbTo(
      leg,
      body,
      own.perUnit,
      shod,
      {
        ...stood.shoes[leg],
        sloshes: 0.3 * swings * Math.sin(7 * left),
      },
      heading(facingYaw(spot) + Math.PI)([
        stood.knees * FISH_PER_UNIT * (1 - passing(left, RISES)),
        0,
        0,
      ]),
    );
  };
  return {
    fish: {
      holds: stance,
      body: left < leaves.body ? null : body,
      crown: left < leaves.crown ? null : crown,
      limbs: { front: limb('front'), back: limb('back') },
    },
    mouth: body(MOUTH_CORNER),
  };
}
