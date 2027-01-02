import { lerp } from '@/scene/shared/lib/ease';

import type { Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import {
  type DoorWall,
  doorwayMiddle,
  face,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';

import {
  type Arm,
  ARM_DOWN,
  type Dress,
  DUMMY,
  type Faced,
  figureAt,
  GROWN,
  reachOf,
  type Stance,
} from '../../figure';
import {
  inLane,
  offSlants,
  SIDE_FRAMES,
  sideAt,
  type SideFrame,
  SIDES,
  slantFrames,
  spotIn,
  wholeSides,
  yawTo,
} from '../../solid';
import { pick } from '../lib/pick';
import {
  type Act,
  type Aged,
  type Chanced,
  NOTHING,
  type Run,
  shown,
  type Staged,
} from './staging';

const SUIT: Dress = {
  clothes: { stuff: 'fabric', tint: 0x16_16_1a },
  flesh: { stuff: 'fabric', tint: 0x1e_1a_16 },
};

/** The yaw looking out of the room through the side `frame` is of. */
const yawOut = ({ into }: SideFrame): number => Math.atan2(-into[2], -into[0]);

/**
 * Someone at the far wall, a slanted one included, facing it, barely moving;
 * there for a few seconds and then not. In a room with no such wall it faces
 * any side from the lane.
 */
export const figure: Act = ({ setting, age, chance }) => {
  const walls = [
    ...wholeSides(setting).map((side) => SIDE_FRAMES[side]),
    ...slantFrames(setting),
  ];
  const wall = sideAt(walls, chance('side'));
  const faced = wall ?? SIDE_FRAMES[pick(SIDES, chance('side'))];
  const tall = GROWN * (0.94 + 0.12 * chance('spot'));
  const feet = spotIn(
    faced,
    inLane(chance('u')),
    0,
    0.09 + (wall === null ? 0 : WALL_HALF),
  );
  return shown(
    figureAt(
      setting.room,
      feet,
      yawOut(faced),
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

/** Where a mannequin's stand is in `setting`'s room, by its act's `chance`. */
export function mannequinFeet(setting: Setting, chance: Run['chance']): Vec3 {
  const reach = reachOf(GROWN);
  return offSlants(
    setting,
    [lerp(reach, 1 - reach, chance('u')), 0.004, inLane(chance('v'))],
    reach,
  );
}

/** Which way a mannequin in `setting`'s room faces: to the `portal` near it, if there is one. */
const mannequinYaw = (
  setting: Setting,
  chance: Run['chance'],
  portal: DoorWall | null,
): number =>
  portal === null
    ? 2 * Math.PI * chance('yaw')
    : yawTo(
        mannequinFeet(setting, chance),
        doorwayMiddle(setting.room, portal),
      );

/** Where the mannequin in `setting`'s room runs from once set alight: its stand, facing as it does there. */
export function mannequinLocation(
  setting: Setting,
  chance: Run['chance'],
  portal: DoorWall | null,
): Location {
  const [u, , v] = mannequinFeet(setting, chance);
  return {
    room: roomKey(setting.room),
    u,
    v,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: mannequinYaw(setting, chance, portal),
  };
}

/** Where a mannequin stands at an instant, which way it faces, and how it holds itself. */
export type OnStand = Faced & { stance: Stance };

/**
 * A mannequin in a pose of its own for each minute it is there: nobody sees it
 * move. With a portal door within `POINTS_WITHIN` rooms every pose turns to
 * the door and points the right arm straight at it, through whatever stands
 * between. Null until the search for the portal has answered.
 */
export function onStand({
  setting,
  age,
  chance,
  portalNear,
}: Staged & Aged & Chanced): OnStand | null {
  const { room } = setting;
  const portal = portalNear(room);
  if (portal === undefined) return null;
  const pose = Math.floor(age / POSE_HELD);
  const arm = (index: number): Arm => ({
    armSwing: 2.6 * chance('raise', 2 * pose + index),
    splayed: 1.2 * chance('spread', 2 * pose + index),
  });
  const door = portal === null ? null : doorwayMiddle(room, portal);
  return {
    room,
    feet: mannequinFeet(setting, chance),
    yaw: mannequinYaw(setting, chance, portal),
    stance: {
      arms: [arm(0), door === null ? arm(1) : { toward: door }],
      headTurn: door === null ? 2.4 * (chance('head', pose) - 0.5) : 0,
      bowed: 0.3 * (chance('lean', pose) - 0.5),
    },
  };
}

/** The plate under a mannequin's `feet`, at `share` of its size. */
export function standPlate(room: Room, [x, y, z]: Vec3, share = 1): Quad {
  const side = 0.08 * share;
  const corner: Vec3 = [x - side / 2, y, z - side / 2];
  return face(corner, [0, 0, side], [side, 0, 0], room, 'metal');
}

/** A shop mannequin on its stand. */
export const mannequin: Act = (staging) => {
  const stood = onStand(staging);
  if (stood === null) return NOTHING;
  const { room, feet, yaw, stance } = stood;
  return shown([
    standPlate(room, feet),
    ...figureAt(room, feet, yaw, GROWN, stance, DUMMY),
  ]);
};
