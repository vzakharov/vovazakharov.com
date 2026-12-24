import {
  type Find,
  looseAt,
  lyingAt,
  type MatchAt,
  MATCHBOX,
  matchboxQuads,
  matchQuads,
  minus,
  plus,
  type Pose,
  type Quad,
  roomKey,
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
  rise,
  viewOf,
} from '../../body';
import { type Axes, CM } from '../../hand';
import {
  BOX_OUT,
  boxBetween,
  fromEye,
  inHand,
  MATCH_GRIP,
  ON_BOX,
  squared,
} from './boxed';
import { RAISED_ELBOW, SHOULDER } from './held';
import { labelOf } from './label-of';
import {
  acrossPinch,
  blended,
  type Coming,
  comingAxes,
  pinchingHand,
} from './pinch';

/** Where a box just taken is looked at, and where a pocketed one goes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];
const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** Where the left hand comes to a drawer from, and its elbow. */
const HELPER_FROM: Vec3 = [0.05, -0.09, -0.05];
const HELPER_ARM: Vec3 = [0.05, -0.1, -0.05];

/** How far from the body a hand on a find lets it trail, and where it has let go, in room sides. */
const TRAILS = [1.2 * ARM_REACH, 2 * ARM_REACH] as const;

/** A match from lying as `a` to being held as `b`, `share` of the way. */
const matchBetween = (a: MatchAt, b: MatchAt, share: number): MatchAt => ({
  tail: blended(a.tail, b.tail, share),
  pointing: unit(blended(a.pointing, b.pointing, share)),
});

/** A match pinched at `at` in a hand of `axes`, pointing `way` as nearly as the pinch lets it. */
function pinched(at: Vec3, axes: Axes, way: Vec3, scale: number): MatchAt {
  const along = squared(way, acrossPinch(axes));
  return { tail: minus(at, times(along, MATCH_GRIP * scale)), pointing: along };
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
  if (!isBox) {
    const inPinch = pinched(at, axes, view.up, scale);
    const match =
      lying === null
        ? inPinch
        : matchBetween(looseAt(lying.find), inPinch, come);
    return [...quads, ...matchQuads(match, 1, room)];
  }
  const inPinch = inHand(at, axes, scale, view);
  const shown = lying === null ? inPinch : boxBetween(lying.box, inPinch, come);
  const boxes = matchboxQuads(shown, 1, room, labelOf(roomKey(took.room)), {
    drawn,
    holds: took.matches,
  });
  if (helping === 0) return [...quads, ...boxes];
  /** The drawer's far end, which the left hand has hold of. */
  const end = plus(
    shown.centred,
    times(shown.lengthwise, MATCHBOX.long * (0.46 + 0.88 * drawn)),
  );
  const helper: Coming = {
    at: blended(from(HELPER_FROM), end, helping),
    arm: from(HELPER_ARM),
    palm: times(view.up, -1),
    side: 'left',
  };
  return [...quads, ...boxes, ...pinchingHand(helper, ON_BOX, scale, room)];
}
