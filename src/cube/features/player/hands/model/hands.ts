import {
  cross,
  dot,
  plus,
  type Pose,
  type Quad,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { glimpse, type Look, type Player, viewOf } from '../../body';
import { hand, inAxes, LOOSE } from '../../hand';
import { takingHand } from './held';
import { matchHands } from './matches';
import { pocketingHand } from './pocketing';
import { thrownQuads } from './thrown';

/** Where the wrists are held before the eyes: ahead, to each side, below. */
const HELD: Vec3 = [0.07, 0.034, -0.04];
/** How far under that the hands hang before they rise into sight. */
const LOWERED = 0.09;

/**
 * Both hands as a shrink's `look` has them `t` seconds in: held before the
 * eyes, palms up and then turned over.
 */
function lookedAt(pose: Pose, look: Look, t: number): Quad[] {
  const { handsUp, turned } = glimpse(look, t);
  if (handsUp <= 0) return [];
  const { n, x, y, scale } = pose;
  const { eye, ahead, right, up } = viewOf(pose);
  const [forth, aside, under] = HELD;
  return ([1, -1] as const).flatMap((side) => {
    const view: readonly [Vec3, Vec3, Vec3] = [ahead, times(right, side), up];
    const wrist = plus(
      eye,
      times(
        inAxes(view, [forth, aside, under - (1 - handsUp) * LOWERED]),
        scale,
      ),
    );
    // Fingers ahead, a little up and in; the thumb outward while the palm
    // faces the eye, which is how the hands come up.
    const along = unit(inAxes(view, [0.9, -0.3, 0.45]));
    const outward = view[1];
    const across = unit(plus(outward, times(along, -dot(outward, along))));
    const square = cross(along, across);
    const through = dot(square, ahead) < 0 ? square : times(square, -1);
    const angle = turned * Math.PI;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return hand(
      wrist,
      [
        along,
        plus(times(across, cos), times(through, sin)),
        plus(times(through, cos), times(across, -sin)),
      ],
      scale,
      { n, x, y },
      LOOSE,
    );
  });
}

/** The hands of `player` and what is in them, in the frame of its pose's room. */
function inSight(player: Player, halfAcross: number): Quad[] {
  const { pose, act, match, found } = player;
  const taking =
    act?.act === 'taking'
      ? takingHand(pose, act)
      : act?.act === 'shrinking'
        ? lookedAt(pose, act.shrinkLook, act.actFor)
        : found === null
          ? []
          : pocketingHand(pose, found);
  const isMatchSeen = match !== null && match.handsUp > 0;
  return isMatchSeen
    ? [...taking, ...matchHands(player, match, halfAcross)]
    : taking;
}

/**
 * The body's hands where it sees them, in the frame of its pose's room, at
 * its own scale: `skin` hands out of `fabric` sleeves. Taking a pill, the one
 * hand that takes it, the pill in it once it is; taking a find, the hands
 * and the find; in a shrink's look, both, held before the eyes. With a
 * matchbox out, both, the box and its match, or the left and an empty box, on
 * their way down where the hands are wanted for any of those. Empty whenever they are out of
 * sight, but for a match they have thrown, in the frame of the room it was
 * thrown in. `halfAcross` is how much the screen shows to each side per unit
 * ahead: what is held up to be looked at stays on it.
 */
export function handsOf(player: Player, halfAcross = Infinity): Quad[] {
  const { pose, thrown } = player;
  const hands = inSight(player, halfAcross);
  return thrown === null
    ? hands
    : [...hands, ...thrownQuads(thrown, viewOf(pose))];
}
