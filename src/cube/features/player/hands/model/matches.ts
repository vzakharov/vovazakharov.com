import {
  burningAt,
  cross,
  dot,
  lyingAt,
  MATCH,
  type MatchAt,
  MATCHBOX,
  type MatchboxAt,
  matchboxQuads,
  matchesAt,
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
  type Acting,
  flickOf,
  foundOf,
  type InHand,
  isUnstruck,
  outOf,
  type Player,
  rise,
  strokeOf,
  type View,
  viewOf,
} from '../../body';
import { type Axes, CM, inAxes } from '../../hand';
import { flameOf, flameQuads, PUFF, smokeQuads, sparkQuads } from './flame';
import { RAISED_ELBOW, SHOULDER } from './held';
import { labelOf } from './label-of';
import {
  acrossPinch,
  blended,
  type Coming,
  comingAxes,
  pinchingHand,
  shutAround,
} from './pinch';

// Places are ahead of the eye, to its right and up, in room sides of a whole
// body, as `held.ts` has them.

/** Where a box just taken is looked at, and where a pocketed one goes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];
const POCKET: Vec3 = [0.045, 0.045, -0.12];

/** Where the left hand comes to a drawer from, and its elbow. */
const HELPER_FROM: Vec3 = [0.05, -0.09, -0.05];
const HELPER_ARM: Vec3 = [0.05, -0.1, -0.05];

/** Where the left hand holds the box to be struck. */
const BOX_AT: Vec3 = [0.074, -0.014, -0.026];
/** How far under where it is struck a match is carried, and how far from its box. */
const RESTS_UNDER = 0.012;
const CLEAR_OF_BOX = 0.005;
/** Where the match is held, once it is lit, to burn up. */
const HEAD_UP: Vec3 = [0.074, 0.013, -0.004];
/** How far under that both hands hang before they rise. */
const LOWERED = 0.1;
/** Where along the striker, from its middle, a stroke starts, and how far one that lights runs, in cm. */
const STROKE = { from: -2.8, run: 6 };

/**
 * Where a flick takes the pinch from where it holds a match up, and the way
 * the match then points: the wrist cocked, and snapped. Ahead, right and up.
 */
const COCKED = {
  by: [-0.014, -0.012, 0.01],
  points: [-0.6, -0.25, 0.8],
} as const;
const SNAPPED = { by: [0.03, 0.02, -0.006], points: [0.85, 0.4, 0.1] } as const;

/** How far shut a hand is on the box, its lid and floor between the pads. */
const ON_BOX = shutAround(MATCHBOX.tall / CM);

/** How far up its stick a match is pinched, in room sides. */
const MATCH_GRIP = 0.0032;

/** How far to the side of upright each of several matches held together points past the last. */
const FANNED = 0.22;

/** Seconds the fingers take to open once they let go of a match. */
const OPENS = 0.07;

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
  return {
    centred: plus(at, times(along, BOX_OUT * scale * CM)),
    lengthwise: along,
    labelward: up,
  };
}

/** A box `share` of the way from lying as `a` to being held as `b`. */
function boxBetween(a: MatchboxAt, b: MatchboxAt, share: number): MatchboxAt {
  const up = unit(blended(a.labelward, b.labelward, share));
  // The nearer end leads, so the box never turns end over end.
  const lead = times(
    a.lengthwise,
    dot(a.lengthwise, b.lengthwise) < 0 ? -1 : 1,
  );
  return {
    centred: blended(a.centred, b.centred, share),
    lengthwise: squared(blended(lead, b.lengthwise, share), up),
    labelward: up,
  };
}

/** Places given as the eye has them, in the room's frame. */
const fromEye =
  ({ eye, ahead, right, up }: View, scale: number) =>
  (at: Vec3): Vec3 =>
    plus(eye, times(inAxes([ahead, right, up], at), scale));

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

/**
 * The hands of a body at `pose` taking a find, and the find from when the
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
  const { out, shut, up, down, isHeld, helping, drawn } = foundOf(act);
  const { find } = act;
  const isBox = find.as === 'matchbox';
  const [lyingBox, loose] = [lyingAt(find), matchesAt(find, find.matches)];
  const [lyingMatch] = loose.slice(Math.floor(loose.length / 2));
  const shoulder = from(SHOULDER);
  /** Where the hand takes hold: a box's near edge, a match's stick by its tail. */
  const hold =
    isBox || lyingMatch === undefined
      ? plus(
          lyingBox.centred,
          times(
            squared(minus(shoulder, lyingBox.centred), lyingBox.labelward),
            BOX_OUT * CM * 0.8,
          ),
        )
      : plus(lyingMatch.tail, times(lyingMatch.pointing, MATCH_GRIP));
  const raised = blended(from(BEFORE_EYES), from(POCKET), down);
  const at = blended(blended(from(POCKET), hold, out), raised, up);
  const coming: Coming = {
    at,
    arm: blended(shoulder, from(RAISED_ELBOW), up),
    palm: blended([0, -1, 0], times(view.right, -1), up),
  };
  const quads = pinchingHand(coming, shut * (isBox ? ON_BOX : 1), scale, room);
  if (!isHeld) return quads;
  const axes = comingAxes(coming);
  if (!isBox) {
    const fanned = loose.map((lies, i) => {
      const lean = (i - (loose.length - 1) / 2) * FANNED;
      const way = plus(view.up, times(view.right, lean));
      return matchBetween(lies, pinched(at, axes, way, scale), up);
    });
    return [...quads, ...fanned.flatMap((each) => matchQuads(each, 1, room))];
  }
  const shown = boxBetween(lyingBox, inHand(at, axes, scale, view), up);
  const boxes = matchboxQuads(shown, 1, room, labelOf(roomKey(find.room)), {
    drawn,
    holds: find.matches,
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

/** Where the match in the hands of a body is, and its box, in its room's frame. */
export function matchPlaced(pose: Pose, act: Player['act'], held: InHand) {
  const { scale } = pose;
  const cm = scale * CM;
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const out = act?.act === 'lighting' ? outOf(act) : 0;
  const { state, caughtFor, handsUp } = held;
  const { poise: towardsBox, drawn } = strokeOf(held);
  const [up, poise] = [rise(handsUp, 0, 1), rise(towardsBox, 0, 1)];
  const isStruck = !isUnstruck(held) && state !== 'struck';
  // The box is done with once the match has flared.
  const boxUp = up * (1 - rise(caughtFor, 0.35, 0.85));
  /** As the eye has it, `share` of the way up from out of sight, at rest under where a match is struck. */
  const low = ([ahead, right, over]: Vec3, share: number): Vec3 =>
    from([
      ahead,
      right,
      over - (1 - share) * LOWERED - (isStruck ? 0 : (1 - poise) * RESTS_UNDER),
    ]);

  // The box, one of its strikers towards the match.
  const boxComing: Coming = {
    at: low(BOX_AT, boxUp),
    arm: from([0.04, -0.04, -0.09]),
    palm: view.right,
    side: 'left',
  };
  const box = inHand(boxComing.at, comingAxes(boxComing), scale, view);
  const beside = cross(box.lengthwise, box.labelward);
  const striker = times(beside, dot(beside, view.right) < 0 ? -1 : 1);

  // The match's head, and the hand that brings it there.
  const lifted = rise(caughtFor, 0.05, 0.35);
  const clear = ((MATCHBOX.wide + MATCH.head) / 2) * scale;
  const onStriker = plus(
    box.centred,
    plus(
      times(
        striker,
        clear + (1 - poise) * (isStruck ? 0 : CLEAR_OF_BOX) * scale,
      ),
      times(box.lengthwise, (STROKE.from + drawn * STROKE.run) * cm),
    ),
  );
  const burning = low(HEAD_UP, up);
  const headHeld = blended(
    blended(onStriker, burning, lifted),
    act?.act === 'lighting' ? act.to : burning,
    out,
  );
  /** The way the match points: at the box to be struck, then up to burn. */
  const heldPointing = unit(
    plus(times(view.up, 0.6 + 0.4 * lifted), times(view.right, lifted - 1)),
  );
  const gripped = (MATCH.long - MATCH_GRIP) * scale;
  const { cocked, snapped } = flickOf(held);
  const seenAs = (way: Vec3): Vec3 =>
    inAxes([view.ahead, view.right, view.up], way);
  /** What is `still` of the match held up, as the flick has it. */
  const flickedTo = (still: Vec3, cock: Vec3, snap: Vec3): Vec3 =>
    blended(blended(still, cock, rise(cocked, 0, 1)), snap, snapped);
  const points = unit(
    flickedTo(heldPointing, seenAs(COCKED.points), seenAs(SNAPPED.points)),
  );
  const pinchHeld = minus(headHeld, times(heldPointing, gripped));
  const pinch = plus(
    pinchHeld,
    times(flickedTo([0, 0, 0], seenAs(COCKED.by), seenAs(SNAPPED.by)), scale),
  );
  const head = plus(pinch, times(points, gripped));
  const coming: Coming = {
    at: pinch,
    arm: blended(from([0.035, 0.05, -0.085]), from(SHOULDER), out),
    palm: blended(times(view.right, -1), [0, -1, 0], out * 0.5),
  };
  const along = squared(points, acrossPinch(comingAxes(coming)));
  return {
    box: boxUp > 0 ? { coming: boxComing, at: box } : null,
    head,
    match: {
      tail: minus(head, times(along, MATCH.long * scale)),
      pointing: along,
    },
    coming: { ...coming, at: minus(head, times(along, gripped)) },
    drawn: state === 'struck' ? drawn : 0,
  };
}

/** The hands of `player`, a body with the box and the match `held` in them, and what they hold: the left alone, where the box is empty. */
export function matchHands(player: Player, held: InHand): Quad[] {
  const { pose, act } = player;
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const { box, head, match, coming, drawn } = matchPlaced(pose, act, held);
  const { state, stateFor: since, caughtFor, burnt } = held;
  const seen = { facing: viewOf(pose), room };
  const flameFoot = burningAt(match, scale, burnt);
  const boxed =
    box === null
      ? []
      : [
          ...pinchingHand(box.coming, ON_BOX, scale, room),
          ...matchboxQuads(box.at, scale, room, labelOf(held.box)),
        ];
  if (state === 'empty') return boxed;
  return [
    ...boxed,
    ...pinchingHand(
      coming,
      state === 'thrown' ? 1 - rise(since, 0, OPENS) : 1,
      scale,
      room,
    ),
    ...(state === 'thrown' ? [] : matchQuads(match, scale, room, burnt)),
    ...(drawn > 0
      ? sparkQuads(head, drawn * 2.2 * CM * scale, drawn, seen)
      : []),
    ...(state === 'lit'
      ? flameQuads(flameFoot, flameOf(held, scale).reaches, caughtFor, seen)
      : []),
    ...(state === 'out'
      ? smokeQuads(
          () => ({ over: flameFoot, plume: PUFF * scale }),
          since,
          seen,
        )
      : []),
  ];
}
