import {
  capAt,
  CM,
  type Find,
  type LyingPen,
  MATCH,
  matchAt,
  MATCHBOX,
  matchboxQuads,
  matchQuads,
  minus,
  PEN_SHAPES,
  penQuads,
  plus,
  roomKey,
  squared,
  times,
  turnedAbout,
  type Vec3,
} from '@/cube/entities/world';

import type { Found, View } from '../../../body';
import {
  acrossPinch,
  BOX_OUT,
  inHand,
  labelOf,
  MATCH_GRIP,
  ON_BOX,
  shutAround,
} from '../../hold';
import type { Hold, Looked, Palm, Raised } from './hold';
import { sheetHeld } from './sheet';

/** Where a thing just taken is pinched before the eyes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];

/** The left hand's elbow as it helps from the side. */
const HELPER_ELBOW: Vec3 = [0.05, -0.1, -0.05];

/** How far up its length from its tail a pen is pinched, of the whole. */
const PEN_GRIP = 0.22;

/** The palm of a hand taking something from above. */
const DOWNWARD: Palm = () => [0, -1, 0];

/**
 * How a match or a pen is held, `long` and pinched `gripped` up from its tail:
 * upright, its face to the eye.
 */
function stickRaised(
  view: View,
  scale: number,
  long: number,
  gripped: number,
): Raised {
  const past = long / 2 - gripped;
  return {
    takenBy: ({ centred, lengthwise }) =>
      minus(centred, times(lengthwise, past)),
    raisedTo: BEFORE_EYES,
    palms: [DOWNWARD, () => times(view.right, -1)],
    inPinch: (at, axes) => {
      const lengthwise = squared(view.up, acrossPinch(axes));
      return {
        centred: plus(at, times(lengthwise, past * scale)),
        lengthwise,
        faceward: squared(times(view.ahead, -1), lengthwise),
      };
    },
    isAlike: false,
  };
}

const matchHeld = (view: View, scale: number): Hold => ({
  ...stickRaised(view, scale, MATCH.long, MATCH_GRIP),
  grip: 1,
  quads: (shown, _, room) => matchQuads(matchAt(shown, scale), scale, room),
  help: null,
});

/** How `pen` is held: the left hand on its cap, and it turned about in the fingers where it has none. */
function penHeld(pen: LyingPen, view: View, scale: number): Hold {
  const { long, wide } = PEN_SHAPES[pen.kind];
  const grip = shutAround(wide / CM);
  return {
    ...stickRaised(view, scale, long, PEN_GRIP * long),
    grip,
    quads: ({ faceward, ...shown }, { drawn, turned }, room) => {
      const angle = 2 * Math.PI * turned;
      const rolled = turnedAbout(faceward, shown.lengthwise, angle);
      const at = { ...shown, faceward: rolled };
      return penQuads(at, scale, room, pen, { drawn });
    },
    help: {
      to: ({ centred, lengthwise }, { drawn }) => {
        const along = capAt(pen.kind, { drawn }) ?? 1;
        return plus(centred, times(lengthwise, (along - 0.5) * long * scale));
      },
      palm: () => view.right,
      grip,
      elbow: HELPER_ELBOW,
    },
  };
}

const boxHeld = (box: Find, view: View, scale: number): Hold => ({
  takenBy: ({ centred, faceward }, shoulder) => {
    const near = squared(minus(shoulder, centred), faceward);
    return plus(centred, times(near, BOX_OUT * CM * 0.8));
  },
  raisedTo: BEFORE_EYES,
  grip: ON_BOX,
  palms: [DOWNWARD, () => times(view.right, -1)],
  inPinch: (at, axes) => inHand(at, axes, scale, view),
  isAlike: true,
  quads: (shown, { drawn }, room) =>
    matchboxQuads(shown, scale, room, labelOf(roomKey(box.room)), {
      drawn,
      holds: box.matches,
    }),
  help: {
    // The drawer's far end.
    to: ({ centred, lengthwise }, { drawn }) =>
      plus(
        centred,
        times(lengthwise, MATCHBOX.long * (0.46 + 0.88 * drawn) * scale),
      ),
    palm: () => times(view.up, -1),
    grip: ON_BOX,
    elbow: HELPER_ELBOW,
  },
});

/**
 * How what is `found` is held, `looked` at as it is, by a body at `scale` that
 * sees by `view`, on a screen that shows `halfAcross` to each side per unit
 * ahead.
 */
export function holdOf(
  { find, held }: Found,
  looked: Looked,
  view: View,
  scale: number,
  halfAcross: number,
): Hold {
  if (find.as === 'haunted-sheet') {
    return sheetHeld(
      view,
      scale,
      halfAcross,
      held?.at ?? null,
      looked,
      find.cut,
    );
  }
  if (find.as === 'pen') return penHeld(find, view, scale);
  return find.as === 'matches'
    ? matchHeld(view, scale)
    : boxHeld(find, view, scale);
}
