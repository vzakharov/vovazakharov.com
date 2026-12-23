import { lerp } from '@/scene/shared/lib/ease';

import { doorwayMiddle, face, type Vec3 } from '@/cube/entities/world';

import {
  type Arm,
  ARM_DOWN,
  type Dress,
  DUMMY,
  figureAt,
  GROWN,
  reachOf,
} from '../../figure';
import {
  inLane,
  onSide,
  shutSides,
  type Side,
  SIDE_FRAMES,
  sideAt,
  SIDES,
  yawTo,
} from '../../solid';
import { pick } from '../lib/pick';
import { type Act, NOTHING, type Run, shown } from './staging';

const SUIT: Dress = {
  clothes: { stuff: 'fabric', tint: 0x16_16_1a },
  flesh: { stuff: 'fabric', tint: 0x1e_1a_16 },
};

/** The yaw looking out of the room through `side`. */
const yawOut = (side: Side): number => {
  const { into } = SIDE_FRAMES[side];
  return Math.atan2(-into[2], -into[0]);
};

/**
 * Someone at the far wall, facing it, barely moving; there for a few seconds
 * and then not. In a room with no wall it faces an open side from the lane.
 */
export const figure: Act = ({ setting, age, chance }) => {
  const side =
    sideAt(shutSides(setting), chance('side')) ?? pick(SIDES, chance('side'));
  const tall = GROWN * (0.94 + 0.12 * chance('spot'));
  const feet = onSide(setting, side, inLane(chance('u')), 0, 0.09);
  return shown(
    figureAt(
      setting.room,
      feet,
      yawOut(side),
      tall,
      {
        arms: [ARM_DOWN, ARM_DOWN],
        headTurn: 0.12 * Math.sin(age * 0.7),
        bowed: 0.02 * Math.sin(age * 0.9),
      },
      SUIT,
    ),
  );
};

/** How long a mannequin holds a pose, in seconds. */
export const POSE_HELD = 60;

/** How many rooms each way from its own a mannequin points at a portal within. */
export const POINTS_WITHIN = 5;

/** Where a mannequin's stand is, in its room's frame, by its act's `chance`. */
export function mannequinFeet(chance: Run['chance']): Vec3 {
  const reach = reachOf(GROWN);
  return [lerp(reach, 1 - reach, chance('u')), 0.004, inLane(chance('v'))];
}

/**
 * A shop mannequin on its stand, in a pose of its own for each minute it is
 * there: nobody sees it move. With a portal door within `POINTS_WITHIN` rooms
 * every pose turns to the door and points the right arm straight at it,
 * through whatever stands between. It is not there until the search for the
 * portal has answered.
 */
export const mannequin: Act = ({ setting, age, chance, portalNear }) => {
  const portal = portalNear(setting.room);
  if (portal === undefined) return NOTHING;
  const pose = Math.floor(age / POSE_HELD);
  const arm = (index: number): Arm => ({
    armSwing: 2.6 * chance('raise', 2 * pose + index),
    splayed: 1.2 * chance('spread', 2 * pose + index),
  });
  const feet = mannequinFeet(chance);
  const door = portal === null ? null : doorwayMiddle(setting.room, portal);
  return shown([
    face(
      [feet[0] - 0.04, 0.004, feet[2] - 0.04],
      [0, 0, 0.08],
      [0.08, 0, 0],
      setting.room,
      'metal',
    ),
    ...figureAt(
      setting.room,
      feet,
      door === null ? 2 * Math.PI * chance('yaw') : yawTo(feet, door),
      GROWN,
      {
        arms: [arm(0), door === null ? arm(1) : { toward: door }],
        headTurn: door === null ? 2.4 * (chance('head', pose) - 0.5) : 0,
        bowed: 0.3 * (chance('lean', pose) - 0.5),
      },
      DUMMY,
    ),
  ]);
};
