import {
  blended,
  type Find,
  looseAt,
  lyingAt,
  type MatchAt,
  MATCHBOX,
  type MatchboxAt,
  matchboxQuads,
  matchQuads,
  minus,
  plus,
  type Pose,
  type Quad,
  roomKey,
  squared,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  ARM_REACH,
  bearing,
  footAt,
  type Found,
  foundOf,
  type Helped,
  rise,
  viewOf,
} from '../../../body';
import { type Axes, CM } from '../../../hand';
import {
  acrossPinch,
  BOX_OUT,
  boxBetween,
  type Coming,
  comingAxes,
  fromEye,
  inHand,
  labelOf,
  MATCH_GRIP,
  ON_BOX,
  pinchingHand,
  RAISED_ELBOW,
  SHOULDER,
} from '../../hold';

/** Where a box just taken is looked at, and where a pocketed one goes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];
const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** How far from the body a hand on a find lets it trail, and where it has let go, in room sides. */
const TRAILS = [1.2 * ARM_REACH, 2 * ARM_REACH] as const;

/** A match pinched at `at` in a hand of `axes`, pointing `way` as nearly as the pinch lets it. */
function pinched(at: Vec3, axes: Axes, way: Vec3, scale: number): MatchAt {
  const along = squared(way, acrossPinch(axes));
  return { tail: minus(at, times(along, MATCH_GRIP * scale)), pointing: along };
}

/** Where the left hand comes to a drawer from, and its elbow. */
const HELPER_FROM: Vec3 = [0.05, -0.09, -0.05];
const HELPER_ARM: Vec3 = [0.05, -0.1, -0.05];

/** The left hand of a body at `pose` helping with the drawer of `box`. */
function drawerHand(
  { centred, lengthwise }: MatchboxAt,
  { helping, drawn }: Helped,
  pose: Pose,
): Quad[] {
  if (helping === 0) return [];
  const { n, x, y, scale } = pose;
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  /** The drawer's far end, which the hand has hold of. */
  const end = plus(
    centred,
    times(lengthwise, MATCHBOX.long * (0.46 + 0.88 * drawn) * scale),
  );
  const coming: Coming = {
    at: blended(from(HELPER_FROM), end, helping),
    arm: from(HELPER_ARM),
    palm: times(view.up, -1),
    side: 'left',
  };
  return pinchingHand(coming, ON_BOX, scale, { n, x, y });
}

/** `find` as a body at `pose` has it, in the frame of its own room, null on another floor. */
function seenFrom({ n, x, y }: Pose, find: Find): Find | null {
  const { room, at } = find;
  if (room.n !== n) return null;
  const [east, up, south] = at;
  return {
    ...find,
    at: [east + Number(room.x - x), up, south + Number(room.y - y)],
  };
}

/**
 * The hands of a body at `pose` with something `found`, and the find from when
 * the world has let it go. The hand stays on the find while the body walks by,
 * as far as an arm goes, and comes along from there.
 */
export function pocketingHand(pose: Pose, found: Found): Quad[] {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const { out, shut, up, down, helping, drawn } = foundOf(found);
  const { stage, told, find: took } = found;
  const find = seenFrom(pose, took);
  const isBox = took.as === 'matchbox';
  const shoulder = from(SHOULDER);
  const pocket = from(POCKET);
  const lying = find === null ? null : { find, box: lyingAt(find) };
  /** Where the hand takes hold: a box's near edge, a match's stick by its tail. */
  const holdOf = (lies: NonNullable<typeof lying>): Vec3 => {
    if (!isBox) {
      const { tail, pointing } = looseAt(lies.find);
      return plus(tail, times(pointing, MATCH_GRIP));
    }
    const { centred, labelward } = lies.box;
    const near = squared(minus(shoulder, centred), labelward);
    return plus(centred, times(near, BOX_OUT * CM * 0.8));
  };
  /** How far the hand is still able to stay by where the find lay. */
  const within =
    lying === null
      ? 0
      : 1 - rise(bearing(pose, footAt(lying.find.at)).away, ...TRAILS);
  const hold = lying === null ? pocket : holdOf(lying);
  const raised = blended(from(BEFORE_EYES), pocket, down);
  const at = blended(blended(pocket, hold, out * within), raised, up);
  const coming: Coming = {
    at,
    arm: blended(shoulder, from(RAISED_ELBOW), up),
    palm: blended([0, -1, 0], times(view.right, -1), up),
  };
  const quads = pinchingHand(coming, shut * (isBox ? ON_BOX : 1), scale, room);
  if (told !== 'done') return quads;
  const axes = comingAxes(coming);
  /** How much of its way from where it lay to the hand's hold the find has come. */
  const come = stage === 'raising' ? Math.max(up, 1 - within) : 0;
  /** A place on the find, as it `lay` and as the pinch has it `held`: it leaves with the hand, wherever that goes. */
  const carried = (lay: Vec3, held: Vec3): Vec3 =>
    plus(at, blended(minus(lay, hold), minus(held, at), come));
  if (!isBox) {
    const inPinch = pinched(at, axes, view.up, scale);
    if (lying === null) return [...quads, ...matchQuads(inPinch, 1, room)];
    const { tail, pointing } = looseAt(lying.find);
    const match: MatchAt = {
      tail: carried(tail, inPinch.tail),
      pointing: unit(blended(pointing, inPinch.pointing, come)),
    };
    return [...quads, ...matchQuads(match, 1, room)];
  }
  const inPinch = inHand(at, axes, scale, view);
  const shown =
    lying === null
      ? inPinch
      : {
          ...boxBetween(lying.box, inPinch, come),
          centred: carried(lying.box.centred, inPinch.centred),
        };
  const boxes = matchboxQuads(shown, 1, room, labelOf(roomKey(took.room)), {
    drawn,
    holds: took.matches,
  });
  const helper = drawerHand(shown, { helping, drawn }, pose);
  return [...quads, ...boxes, ...helper];
}
