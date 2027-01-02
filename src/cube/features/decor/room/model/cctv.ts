import { pick } from '@/kernel/shared/lib/collections';

import { clamp } from '@/scene/shared/lib/ease';

import { CEILING_HEIGHT, METRE } from '@/cube/shared/lib/room-shape';
import {
  CORNER_AT,
  type Doored,
  type Gazing,
  type GroundPose,
  isLost,
  type Lots,
  opens,
  plus,
  type Pose,
  type Quad,
  type Room,
  roomKey,
  type RoomSide,
  type Stationed,
  stepped,
  STEPS,
  STRAIGHT,
  type Suite,
  suiteOf,
  type Vec3,
  wayOut,
  type WithCameras,
} from '@/cube/entities/world';

import { carriedQuads, type Mapping, yawed } from '../../place';
import { toolsFor } from '../../tools';

/** A security camera: the room it hangs in, the point it turns about there, and its gaze at rest. */
export type Cctv = Stationed & Gazing;

/**
 * How far it hangs from the walls of its corner, in room sides: the one across
 * from the room it watches, and the one beside. Both clear what stands against
 * them, tall enough on some floors to fill the picture, and they differ, so
 * that two in one corner, each over a room of its own, hang apart.
 */
const OFF = { across: 0.24, beside: 0.32 };
/** The same where a slanted wall runs across the corner, which it then hangs before the middle of. */
const OFF_SLANT = { across: 0.4, beside: 0.32 };
/** How far under the ceiling it turns, in metres. */
const UNDER = 0.25;
const HUNG_AT = CEILING_HEIGHT - UNDER * METRE;

/** How far down the one over a platform looks, in radians. */
const DOWN_PLATFORM = 0.16;

/** How far to either side it turns, in radians, and the seconds it takes there and back. */
const TURNS = 0.3;
const TURNS_IN = 24;
/** How much further its motor would turn it than it may go, which has it rest at either end. */
const STRAINS = 1.6;

/** How far before the point it turns about its glass is, in metres. */
const GLASS_AT = 0.23;

const WHITE = 0xdc_da_d0;
const DARK = 0x14_15_18;
const GLASS = 0x2a_34_48;
const LIT = 0xff_2a_18;

/**
 * The camera over `way` out of a suite: in the room before it, hung from the
 * ceiling in the far corner of that, the one of the two by a wall where one
 * is. Null for a way that is shut, which no suite that sold has.
 */
function hungBefore(walls: Doored, { room, step }: RoomSide): Cctv | null {
  if (!opens(walls, room, step)) return null;
  const { slants = STRAIGHT } = walls;
  const front = stepped(room, step);
  const side = STEPS.indexOf(step);
  const [right, left] = [STEPS[(side + 1) % 4], STEPS[(side + 3) % 4]];
  if (right === undefined || left === undefined) return null;
  const isLeft = opens(walls, front, right) && !opens(walls, front, left);
  const beside = isLeft ? left : right;
  const isCut = slants.cutsOf(front).some(({ corner }) => {
    const { u, v } = CORNER_AT[corner];
    return (
      u - 0.5 === (step[0] + beside[0]) / 2 &&
      v - 0.5 === (step[1] + beside[1]) / 2
    );
  });
  const off = isCut ? OFF_SLANT : OFF;
  const hung = (axis: 0 | 1): number =>
    0.5 + step[axis] * (0.5 - off.across) + beside[axis] * (0.5 - off.beside);
  const at: Vec3 = [hung(0), HUNG_AT, hung(1)];
  // To the middle of the floor of the room it watches.
  const [east, south] = [0.5 - step[0] - at[0], 0.5 - step[1] - at[2]];
  return {
    room: front,
    at,
    yaw: Math.atan2(south, east),
    elevation: -Math.atan2(HUNG_AT, Math.hypot(east, south)),
  };
}

/** The camera over `suite`; null for one open on no side. */
export const cctvOver = (walls: Doored, suite: Suite): Cctv | null =>
  hungBefore(walls, wayOut(walls, suite));

/** The cameras hung in `rooms`, each over a suite somebody bought. */
export const cctvsIn = (
  walls: Doored,
  { sold }: Lots,
  rooms: readonly Room[],
): Cctv[] =>
  rooms.flatMap((front) =>
    STEPS.flatMap((back) => {
      const room = stepped(front, back);
      const owner = sold.get(roomKey(room))?.owner;
      if (owner === undefined || isLost(walls, room)) return [];
      const way = wayOut(
        walls,
        suiteOf(walls, room, (key) => sold.get(key)?.owner === owner),
      );
      const isThis =
        roomKey(way.room) === roomKey(room) &&
        roomKey(stepped(room, way.step)) === roomKey(front);
      const cctv = isThis ? hungBefore(walls, way) : null;
      return cctv === null ? [] : [cctv];
    }),
  );

/** The camera over a platform. */
export const cctvOverPlatform = ({ u, v, yaw, ...room }: GroundPose): Cctv => ({
  room: pick(room, 'n', 'x', 'y'),
  at: [u, HUNG_AT, v],
  yaw,
  elevation: -DOWN_PLATFORM,
});

/** The cameras hung in `rooms`, each over the platforms of a station. */
export const cctvsOverPlatforms = (
  { cameraIn }: WithCameras,
  rooms: readonly Room[],
): Cctv[] =>
  rooms.flatMap((room) => {
    const camera = cameraIn(room);
    return camera === null ? [] : [cctvOverPlatform(camera)];
  });

/** Where `cctv` looks `seconds` past the epoch: at rest at 0. */
function gazeOf({ yaw, elevation }: Cctv, seconds: number): Gazing {
  const strained = STRAINS * Math.sin((2 * Math.PI * seconds) / TURNS_IN);
  const turned = TURNS * clamp(strained, -1, 1);
  return { yaw: yaw + turned, elevation };
}

/** A frame that looks along its z turned to look along the gaze. */
function aimed({ yaw, elevation }: Gazing): Mapping {
  const [cos, sin] = [Math.cos(elevation), Math.sin(elevation)];
  const about = yawed(Math.PI / 2 - yaw);
  return ([x, y, z]) => about([x, y * cos + z * sin, z * cos - y * sin]);
}

/** An eye at the glass of `cctv`, `seconds` past the epoch. */
export function cctvEye(cctv: Cctv, seconds: number): Pose {
  const gaze = gazeOf(cctv, seconds);
  const glass = aimed(gaze)([0, 0, GLASS_AT * METRE]);
  const [u, eyeAbove, v] = plus(cctv.at, glass);
  return { ...cctv.room, ...gaze, u, v, eyeAbove, scale: 1 };
}

/** `cctv` as it is turned `seconds` past the epoch, in its room's frame. */
export function cctvQuads(cctv: Cctv, seconds: number): Quad[] {
  const { block, disc } = toolsFor(cctv.room);
  const turned = aimed(gazeOf(cctv, seconds));
  const hung: Mapping = (point) => plus(cctv.at, point);
  const stem = [
    block([0, 0.04, -0.015], [0.03, UNDER - 0.04, 0.03], 'metal', WHITE),
    block([0, UNDER - 0.02, -0.05], [0.1, 0.02, 0.1], 'metal', WHITE),
  ];
  const head = [
    block([0, -0.055, -0.12], [0.12, 0.11, 0.3], 'metal', WHITE),
    block([0, 0.055, -0.14], [0.15, 0.012, 0.37], 'metal', WHITE),
    block([0, -0.048, 0.18], [0.104, 0.096, 0.008], 'plastic', DARK),
    disc([0, 0.004, 0.188], 0.036, 0.022, 'glass', DARK, { lid: GLASS }),
    block([0.036, -0.04, 0.188], [0.014, 0.014, 0.004], 'screen', LIT),
  ];
  return [
    ...carriedQuads(stem.flat(), hung, (direction) => direction),
    ...carriedQuads(head.flat(), (point) => hung(turned(point)), turned),
  ];
}
