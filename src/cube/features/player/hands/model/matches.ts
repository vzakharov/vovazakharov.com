import {
  box,
  cross,
  dot,
  lyingAt,
  MATCHBOX,
  type MatchboxAt,
  matchboxQuads,
  minus,
  plus,
  type Pose,
  type Quad,
  type Room,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  type Acting,
  boxedOf,
  handsStriking,
  isRasping,
  rise,
  strokeOf,
  type View,
  viewOf,
} from '../../body';
import { type Axes, CM, inAxes } from '../../hand';
import { flameQuads, smokeQuads, sparkQuads } from './flame';
import { ELBOW, SHOULDER } from './held';
import {
  acrossPinch,
  comingAxes,
  type Coming,
  partWay,
  pinchingHand,
  shutAround,
} from './pinch';

// Places are ahead of the eye, to its right and up, in room sides of a whole
// body, as `held.ts` has them.

/** Where a box just taken is looked at, and where a pocketed one goes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];
const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** Where the left hand holds the box to be struck. */
const BOX_AT: Vec3 = [0.074, -0.014, -0.026];
/** Where the match is held, once it is lit, to burn up. */
const HEAD_UP: Vec3 = [0.074, 0.013, -0.004];
/** How far under that both hands hang before they rise. */
const LOWERED = 0.1;
/** Where along the striker, from its middle, a stroke starts, and how far one that lights runs, in cm. */
const STROKE = { from: -2.8, run: 6 };

/** A match, in centimetres: how long, how thick, and its head. */
const MATCH = { long: 5.4, thick: 0.24, head: 0.42, headLong: 0.7 };
const PAINTS = { stick: 0xd8_b8_80, head: 0x8a_1a_10, char: 0x12_10_0e };

/** How high a match burns, in centimetres, and how much higher as it flares. */
const FLAME = { high: 3.4, flare: 1.1 };

/** How far shut a hand is on the box, its lid and floor between the pads. */
const ON_BOX = shutAround(MATCHBOX.tall / CM);

/** How far out of the pinch the box's middle is, along the fingers, in cm. */
const BOX_OUT = 3.6;

/** The unit part of `way` square to `to`. */
const squared = (way: Vec3, to: Vec3): Vec3 =>
  unit(minus(way, times(to, dot(way, to))));

/**
 * How the box stands in a hand of `axes`, pinched at `at` by its lid and
 * floor, by a body at `scale`: on along the fingers, its label to the eye of
 * `view`.
 */
function inHand(at: Vec3, axes: Axes, scale: number, view: View): MatchboxAt {
  const across = acrossPinch(axes);
  const up = times(across, dot(across, view.ahead) > 0 ? -1 : 1);
  const along = squared(axes[0], up);
  return { centre: plus(at, times(along, BOX_OUT * scale * CM)), along, up };
}

/** A box `share` of the way from lying as `a` to being held as `b`. */
function boxBetween(a: MatchboxAt, b: MatchboxAt, share: number): MatchboxAt {
  const up = unit(partWay(a.up, b.up, share));
  // The nearer end leads, so the box never turns end over end.
  const lead = times(a.along, dot(a.along, b.along) < 0 ? -1 : 1);
  return {
    centre: partWay(a.centre, b.centre, share),
    along: squared(partWay(lead, b.along, share), up),
    up,
  };
}

/** Places given as the eye has them, in the room's frame. */
const fromEye =
  ({ eye, ahead, right, up }: View, scale: number) =>
  (at: Vec3): Vec3 =>
    plus(eye, times(inAxes([ahead, right, up], at), scale));

/**
 * The hand of a body at `pose` taking a matchbox, and the box from when the
 * world has let it go.
 */
export function pocketingHand(
  pose: Pose,
  act: Acting<'pocketing'>['act'],
): Quad[] {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const { out, shut, up, down, isHeld } = boxedOf(act);
  const lying = lyingAt(act.box);
  const shoulder = from(SHOULDER);
  /** Where the hand holds the box as it lies: its near edge. */
  const edge = plus(
    lying.centre,
    times(squared(minus(shoulder, lying.centre), lying.up), BOX_OUT * CM * 0.8),
  );
  const raised = partWay(from(BEFORE_EYES), from(POCKET), down);
  const at = partWay(partWay(from(POCKET), edge, out), raised, up);
  const coming: Coming = {
    at,
    arm: partWay(shoulder, from(ELBOW), up),
    palm: partWay([0, -1, 0], times(view.right, -1), up),
  };
  const quads = pinchingHand(coming, shut * ON_BOX, scale, room);
  if (!isHeld) return quads;
  const held = inHand(at, comingAxes(coming), scale, view);
  return [...quads, ...matchboxQuads(boxBetween(lying, held, up), 1, room)];
}

/** A match from `foot` up `along` it, whole, burning or burnt, in a hand of a body at `scale`. */
function matchQuads(
  foot: Vec3,
  along: Vec3,
  burnt: number,
  scale: number,
  room: Room,
): Quad[] {
  const cm = scale * CM;
  const p = squared([0.3, 0.1, 1], along);
  const q = cross(along, p);
  const stick = (from: number, to: number, thick: number, paint: number) =>
    box(
      plus(
        plus(foot, times(along, from * cm)),
        times(plus(p, q), (-thick / 2) * cm),
      ),
      [
        times(p, thick * cm),
        times(q, thick * cm),
        times(along, (to - from) * cm),
      ],
      room,
      'wood',
      paint,
    );
  const { long, thick, head, headLong } = MATCH;
  const neck = long - headLong;
  const charred = neck - burnt * 1.6;
  return [
    ...stick(0, charred, thick, PAINTS.stick),
    ...(burnt > 0 ? stick(charred, neck, thick * 0.9, PAINTS.char) : []),
    ...stick(neck, long, head, burnt > 0 ? PAINTS.char : PAINTS.head),
  ];
}

/** Both hands of a body at `pose` lighting a mannequin, the matchbox in the left. */
export function strikingHands(
  pose: Pose,
  act: Acting<'striking'>['act'],
): Quad[] {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const cm = scale * CM;
  const view = viewOf(pose);
  const { up, out, matchFor } = handsStriking(act);
  const sunk = (1 - up) * LOWERED;
  const from = fromEye(view, scale);
  const low = ([ahead, right, over]: Vec3): Vec3 =>
    from([ahead, right, over - sunk]);
  const seen = { view, room };

  // The box, one of its strikers towards the match.
  const boxComing: Coming = {
    at: low(BOX_AT),
    arm: from([0.04, -0.04, -0.09]),
    palm: view.right,
    side: 'left',
  };
  const box = inHand(boxComing.at, comingAxes(boxComing), scale, view);
  const beside = cross(box.along, box.up);
  const striker = times(beside, dot(beside, view.right) < 0 ? -1 : 1);

  // The match's head, and the hand that brings it there.
  const { stage, stroke, match } = act;
  const lit = match !== 'fresh';
  const lifted = stage === 'flaring' ? rise(matchFor, 0.05, 0.35) : lit ? 1 : 0;
  const far = stage === 'poised' ? Math.min(1, strokeOf(stroke)) : lit ? 1 : 0;
  const onStriker = plus(
    box.centre,
    plus(
      times(striker, (MATCHBOX.wide / 2) * scale + (MATCH.head / 2) * cm),
      times(box.along, (STROKE.from + far * STROKE.run) * cm),
    ),
  );
  const head = partWay(partWay(onStriker, low(HEAD_UP), lifted), act.to, out);
  /** The way the match points: at the box to be struck, then up to burn. */
  const points = unit(
    plus(times(view.up, 0.6 + 0.4 * lifted), times(view.right, lifted - 1)),
  );
  const matchComing: Coming = {
    at: minus(head, times(points, MATCH.long * cm)),
    arm: partWay(from([0.035, 0.05, -0.085]), from(SHOULDER), out),
    palm: partWay(times(view.right, -1), [0, -1, 0], out * 0.5),
  };
  const along = squared(points, acrossPinch(comingAxes(matchComing)));
  const foot = minus(head, times(along, MATCH.long * cm));
  const burnt =
    match === 'fresh'
      ? 0
      : stage === 'lowering'
        ? 1
        : Math.min(1, 0.2 + matchFor * 0.35);
  const flare =
    stage === 'flaring'
      ? rise(matchFor, 0, 0.08) - rise(matchFor, 0.2, 0.5)
      : 0;
  return [
    ...pinchingHand(boxComing, ON_BOX, scale, room),
    ...matchboxQuads(box, scale, room),
    ...pinchingHand(
      { ...matchComing, at: plus(foot, times(along, 0.9 * cm)) },
      1,
      scale,
      room,
    ),
    ...matchQuads(foot, along, burnt, scale, room),
    ...(stage === 'poised' && isRasping(stroke)
      ? sparkQuads(head, far * 2.2 * cm, matchFor, seen)
      : []),
    ...(match === 'lit'
      ? flameQuads(
          head,
          FLAME.high * (1 + flare * FLAME.flare) * cm,
          matchFor,
          seen,
        )
      : []),
    ...(match === 'out'
      ? smokeQuads(head, FLAME.high * cm, matchFor, seen)
      : []),
  ];
}
