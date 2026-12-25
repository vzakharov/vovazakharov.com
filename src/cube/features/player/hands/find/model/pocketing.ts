import {
  blended,
  lyingAt,
  minus,
  type Pose,
  type Quad,
  type Takeable,
  type ThingAt,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  ARM_REACH,
  bearing,
  footAt,
  type Found,
  foundOf,
  rise,
  viewOf,
} from '../../../body';
import {
  carriedBetween,
  type Coming,
  comingAxes,
  fromEye,
  leading,
  pinchingHand,
  RAISED_ELBOW,
  SHOULDER,
} from '../../hold';
import { holdOf } from './holds';

/** Where a thing goes that is pocketed. */
const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** How far from the body a hand on a find lets it trail, and where it has let go, in room sides. */
const TRAILS = [1.2 * ARM_REACH, 2 * ARM_REACH] as const;

/** Where the left hand comes to help from. */
const HELPER_FROM: Vec3 = [0.05, -0.09, -0.05];

/** `find` as it lies for a body at `pose`, in the frame of its own room, null on another floor. */
function lyingFor({ n, x, y }: Pose, find: Takeable): ThingAt | null {
  const { room, at } = find;
  if (room.n !== n) return null;
  const [east, up, south] = at;
  return lyingAt({
    ...find,
    at: [east + Number(room.x - x), up, south + Number(room.y - y)],
  });
}

/**
 * The hands of a body at `pose` with something `found`, and the find from when
 * the world has let it go. The hand stays on the find while the body walks by,
 * as far as an arm goes, and comes along from there. `halfAcross` is how much
 * the screen shows to each side per unit ahead.
 */
export function pocketingHand(
  pose: Pose,
  found: Found,
  halfAcross: number,
): Quad[] {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const looked = foundOf(found);
  const { out, shut, up, down, helping } = looked;
  const { stage, told, find } = found;
  const hold = holdOf(find, view, scale, halfAcross);
  const lying = lyingFor(pose, find);
  const shoulder = from(SHOULDER);
  const pocket = from(POCKET);
  /** How far the hand is still able to stay by where the find lay. */
  const within =
    lying === null
      ? 0
      : 1 - rise(bearing(pose, footAt(lying.centred)).away, ...TRAILS);
  const taken = lying === null ? pocket : hold.takenBy(lying, shoulder);
  const raised = blended(from(hold.raisedTo), pocket, down);
  const at = blended(blended(pocket, taken, out * within), raised, up);
  const arm = blended(shoulder, from(RAISED_ELBOW), up);
  const along = unit(minus(at, arm));
  const [taking, holding] = hold.palms;
  const coming: Coming = {
    at,
    arm,
    palm: blended(taking(along), holding(along), up),
  };
  const quads = pinchingHand(coming, shut * hold.grip, scale, room);
  if (told !== 'done') return quads;
  const inPinch = hold.inPinch(at, comingAxes(coming));
  /** How much of its way from where it lay to the hand's hold the find has come. */
  const come = stage === 'raising' ? Math.max(up, 1 - within) : 0;
  const shown =
    lying === null
      ? inPinch
      : carriedBetween(
          {
            thing: hold.isAlike ? leading(lying, inPinch) : lying,
            by: taken,
          },
          { thing: inPinch, by: at },
          come,
        );
  const things = [...quads, ...hold.quads(shown, looked, room)];
  const { help } = hold;
  if (help === null || helping === 0) return things;
  const [to, elbow] = [help.to(shown, looked), from(help.elbow)];
  const helpAt = blended(from(HELPER_FROM), to, helping);
  const helper: Coming = {
    at: helpAt,
    arm: elbow,
    palm: help.palm(unit(minus(helpAt, elbow))),
    side: 'left',
  };
  return [...things, ...pinchingHand(helper, help.grip, scale, room)];
}
