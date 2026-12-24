import {
  burningAt,
  cross,
  dot,
  MATCH,
  MATCHBOX,
  matchboxQuads,
  matchQuads,
  minus,
  plus,
  type Pose,
  type Quad,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  flickOf,
  type InHand,
  isUnstruck,
  outOf,
  type Player,
  rise,
  strokeOf,
  viewOf,
  viewOver,
} from '../../body';
import { CM, inAxes } from '../../hand';
import { fromEye, inHand, MATCH_GRIP, ON_BOX, squared } from './boxed';
import { drawerHand } from './drawer-hand';
import { flameOf, flameQuads, PUFF, smokeQuads, sparkQuads } from './flame';
import { SHOULDER } from './held';
import { labelOf } from './label-of';
import {
  acrossPinch,
  blended,
  type Coming,
  comingAxes,
  pinchingHand,
} from './pinch';
import { lookedOver } from './viewed';

// Places are ahead of the eye, to its right and up, in room sides of a whole
// body, as `held.ts` has them.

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

/** Seconds the fingers take to open once they let go of a match. */
const OPENS = 0.07;

/**
 * Where the match in the hands of a body is, and its box, in its room's frame.
 * `halfAcross` matters to a box looked at alone, as `lookedOver` has it.
 */
export function matchPlaced(
  pose: Pose,
  act: Player['act'],
  held: InHand,
  halfAcross = Infinity,
) {
  const { scale } = pose;
  const cm = scale * CM;
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const out = act?.act === 'lighting' ? outOf(act) : 0;
  const { state, caughtFor, handsUp, viewing } = held;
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
  /** How far the match is out of the way of a look at its box. */
  const sunk = viewing === null ? 0 : viewOver(viewing).up * LOWERED;
  const pinch = plus(
    pinchHeld,
    times(
      minus(
        flickedTo([0, 0, 0], seenAs(COCKED.by), seenAs(SNAPPED.by)),
        times(view.up, sunk),
      ),
      scale,
    ),
  );
  const head = plus(pinch, times(points, gripped));
  const coming: Coming = {
    at: pinch,
    arm: blended(from([0.035, 0.05, -0.085]), from(SHOULDER), out),
    palm: blended(times(view.right, -1), [0, -1, 0], out * 0.5),
  };
  const along = squared(points, acrossPinch(comingAxes(coming)));
  const rest = { coming: boxComing, at: box };
  const boxHeld =
    viewing === null
      ? rest
      : lookedOver(rest, viewing, view, scale, halfAcross);
  return {
    box: boxUp > 0 ? boxHeld : null,
    head,
    match: {
      tail: minus(head, times(along, MATCH.long * scale)),
      pointing: along,
    },
    coming: { ...coming, at: minus(head, times(along, gripped)) },
    drawn: state === 'struck' ? drawn : 0,
  };
}

/** The hands of `player`, a body with the box and the match `held` in them, and what they hold: the left alone, where the box is empty, but for the right one's part in a look at it. */
export function matchHands(
  player: Player,
  held: InHand,
  halfAcross: number,
): Quad[] {
  const { pose, act } = player;
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const { box, head, match, coming, drawn } = matchPlaced(
    pose,
    act,
    held,
    halfAcross,
  );
  const { state, stateFor: since, caughtFor, burnt, viewing } = held;
  const view = viewOf(pose);
  const seen = { facing: view, room };
  const { helping, drawn: open } =
    viewing === null ? { helping: 0, drawn: 0 } : viewOver(viewing);
  const flameFoot = burningAt(match, scale, burnt);
  const boxed =
    box === null
      ? []
      : [
          ...pinchingHand(box.coming, ON_BOX, scale, room),
          ...matchboxQuads(box.at, scale, room, labelOf(held.box), {
            drawn: open,
            holds: viewing?.holds ?? 0,
          }),
          ...drawerHand(box.at, { helping, drawn: open }, 'right', pose),
        ];
  // The match is out of sight before the hand that had it comes for the drawer.
  if (state === 'empty' || helping > 0) return boxed;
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
