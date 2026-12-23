import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import type { Death } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import { shortTurn } from '@/cube/shared/lib/turn';
import { type Pose, type Posed, roomAt, roomKey } from '@/cube/entities/world';
import { IDLING, type Someone } from '@/cube/features/happenings';

import { offTo } from './visitors';

/**
 * The scene of a death, in seconds from its start: the eye is turned on the
 * face as it draws back to look, held there while its mouth opens, and taken.
 */
export const DYING = {
  turned: 0.45,
  lunges: 1.2,
  /** The mouth reaches the eye. */
  contact: 1.5,
  /** The eye is down it, and sees nothing. */
  dark: 1.8,
  /** The dark lasts till here at least. */
  over: 3.6,
} as const;

/**
 * How far off the being hangs, draws near while it looks, and stops, in room
 * sides: near enough all along that there is little but its face to see.
 */
const NEAR = { hangs: 0.24, looks: 0.205, there: 0.18 } as const;

/** How far on into the mouth the eye goes, in room sides. */
const SWALLOWED = 0.011;

/** Room the being takes in front of the eye, and how close to a wall it goes. */
const CLEARANCE = { ahead: 0.32, wall: 0.08 } as const;

/** Directions tried round the eye for one with that room. */
const WAYS = 24;

/** How high the face is that the eye is turned on, in room sides of the being's own size. */
const FACE = 0.345;

const TURN = 2 * Math.PI;

/** What a death is staged with: a gaze held `still` is cut to the face and driven nowhere. */
type Staging = { still: boolean };

/** Where the being of a death stood. */
export const killerOf = ({ by: { room, ...at } }: Death) => ({
  ...roomAt(room),
  ...at,
});

/** The eye of whoever died, looking level the way they faced. */
export const eyeOf = ({ pose: { room, ...at } }: Death): Pose => ({
  ...roomAt(room),
  ...at,
  elevation: 0,
});

/** `eye` where it still is in the room of `death`, else where the world saw it die. */
export const dyingEye = (death: Death, eye: Pose): Pose =>
  roomKey(eye) === death.pose.room && eye.eyeAbove > 0 ? eye : eyeOf(death);

const isWithin = (at: number): boolean =>
  at >= CLEARANCE.wall && at <= 1 - CLEARANCE.wall;

/** The way from `eye` nearest to `yaw` that has room for a body within the walls. */
function clearWay({ u, v }: Pose, yaw: number): number {
  for (let step = 0; step <= WAYS / 2; step += 1) {
    for (const side of [1, -1]) {
      const way = yaw + (side * step * TURN) / WAYS;
      if (
        isWithin(u + CLEARANCE.ahead * Math.cos(way)) &&
        isWithin(v + CLEARANCE.ahead * Math.sin(way))
      )
        return way;
    }
  }
  return yaw;
}

/** How far off the being is `t` seconds in, from the `first` it took hold at. */
function nearnessAt(t: number, first: number, still: boolean): number {
  if (still) return NEAR.looks;
  const { turned, lunges, contact } = DYING;
  if (t < turned) return lerp(first, NEAR.hangs, smooth(ramp(t, 0, turned)));
  if (t < lunges) return lerp(NEAR.hangs, NEAR.looks, ramp(t, turned, lunges));
  return lerp(NEAR.looks, NEAR.there, ramp(t, lunges, contact) ** 2);
}

/**
 * The scene of `death` `t` seconds in, for an eye that was at `eye`: where it
 * is, and the being before it. The same whichever way the eye was turned.
 */
export function dyingAt(
  death: Death,
  eye: Pose,
  t: number,
  { still }: Staging,
): Posed & AtEpoch & { killer: Someone } {
  const { scale } = death.by;
  const { n, x, y, u, v, eyeAbove, yaw, elevation } = eye;
  const [du, dv] = offTo(eye, killerOf(death));
  const came = Math.atan2(dv, du);
  const share = still ? 1 : smooth(ramp(t, 0, DYING.turned));
  const way = came + share * shortTurn(clearWay(eye, came) - came);
  const near = nearnessAt(t, Math.min(NEAR.hangs, Math.hypot(du, dv)), still);
  const [east, south] = [Math.cos(way), Math.sin(way)];
  const taken = ramp(near, NEAR.looks, NEAR.there);
  const into = still ? 0 : SWALLOWED * ramp(t, DYING.contact, DYING.dark);
  const shivers = still ? 0 : 0.006 * share * (1 - taken);
  const raised = Math.atan2(FACE * scale - eyeAbove, near) * (1 - taken);
  const turned = yaw + share * shortTurn(way - yaw);
  return {
    pose: {
      ...eye,
      u: u + into * east,
      v: v + into * south,
      yaw: turned + shivers * Math.sin(43 * t),
      elevation: lerp(elevation, raised, share) + shivers * Math.sin(31 * t),
    },
    killer: {
      room: { n, x, y },
      feet: [u + near * east, 0, v + near * south],
      yaw: way + Math.PI,
      scale,
      going: IDLING,
      // Long enough into its lunge for its eyes to be open and its arms out.
      being: { state: 'lunging', since: death.at - 2000 },
      watches: [u, eyeAbove, v],
    },
    epochMs: death.at + 1000 * t,
  };
}
