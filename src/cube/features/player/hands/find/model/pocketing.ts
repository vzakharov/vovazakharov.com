import {
  blended,
  type Facet,
  lyingAt,
  minus,
  type Pose,
  sheetFacets,
  type Takeable,
  type ThingAt,
  unit,
  type Vec3,
  type WithQuads,
} from '@/cube/entities/world';

import {
  ARM_REACH,
  bearing,
  footAt,
  type Found,
  foundOf,
  outOf,
  type Player,
  rise,
  viewOf,
  type WithSheet,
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
import { POCKET } from './hold';
import { holdOf } from './holds';
import { pinningHands } from './pinned';
import { bendOf } from './sheet';

/** A sheet in the hands, by the face there is to draw on: what is on it, and on its back, is the page's to know. */
export type HeldSheet = WithSheet & { facets: readonly Facet[] };

/** Hands and all they hold but a sheet, and that sheet, if they have one. */
export type InHands = WithQuads & { held: HeldSheet | null };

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
 * as far as an arm goes, and comes along from there. One the player had already
 * is up from the pocket, and a sheet the body's `act` is pinning goes on to its
 * wall. `halfAcross` is how much the screen shows to each side per unit ahead.
 */
export function pocketingHand(
  { pose, act }: Player,
  found: Found,
  halfAcross: number,
): InHands {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const looked = foundOf(found);
  const { out, shut, up, down, helping } = looked;
  const { stage, told, find, wasCarried } = found;
  const hold = holdOf(found, looked, view, scale, halfAcross);
  const lying = wasCarried ? null : lyingFor(pose, find);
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
  const hand = pinchingHand(coming, shut * hold.grip, scale, room);
  if (told !== 'done') return { quads: hand, held: null };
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
  const heldAs = (seen: ThingAt, wayOut = 0): HeldSheet | null =>
    find.as === 'haunted-sheet'
      ? {
          sheet: find,
          facets: sheetFacets(
            seen,
            scale,
            room,
            bendOf(looked, wayOut),
            find.cut,
          ),
        }
      : null;
  if (act?.act === 'pinning' && act.stage !== 'readying') {
    // One that stays on the wall lies flat on it.
    const wayOut = act.isDone ? 1 : outOf(act);
    const { quads, seen } = pinningHands(shown, act, view, scale, room);
    return { quads, held: heldAs(seen, wayOut) };
  }
  const quads = [...hand, ...hold.quads(shown, looked, room)];
  const held = heldAs(shown);
  const { help } = hold;
  if (help === null || helping === 0) return { quads, held };
  const [to, elbow] = [help.to(shown, looked), from(help.elbow)];
  const helpAt = blended(from(HELPER_FROM), to, helping);
  const helper: Coming = {
    at: helpAt,
    arm: elbow,
    palm: help.palm(unit(minus(helpAt, elbow))),
    side: 'left',
  };
  return {
    quads: [...quads, ...pinchingHand(helper, help.grip, scale, room)],
    held,
  };
}
