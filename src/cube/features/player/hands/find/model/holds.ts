import {
  capAt,
  dot,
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
  type Quad,
  type Room,
  roomKey,
  SHEET_SIZE,
  sheetBack,
  sheetFacets,
  squared,
  type Takeable,
  type ThingAt,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import type { foundOf, View } from '../../../body';
import { type Axes, CM, turnedAbout } from '../../../hand';
import {
  acrossPinch,
  BOX_OUT,
  inHand,
  labelOf,
  MATCH_GRIP,
  ON_BOX,
  palmFor,
  RAISED_ELBOW,
  shutAround,
} from '../../hold';

/** Where the hands are with a find, as `foundOf` has them. */
type Looked = ReturnType<typeof foundOf>;

/** The way a palm faces whose fingers run `along`. */
type Palm = (along: Vec3) => Vec3;

/** Where a hand takes hold of one kind of find, and where it has it from there on. */
type Raised = {
  /** Where the hand takes hold of it where it lies, coming from `shoulder`. */
  takenBy: (lying: ThingAt, shoulder: Vec3) => Vec3;
  /** Where that hand has it before the eyes, as they have it. */
  raisedTo: Vec3;
  /** The way the palm faces as it takes it, and once it is up. */
  palms: readonly [taking: Palm, raised: Palm];
  /** Where it is in a hand of `axes` that pinches it at `at`. */
  inPinch: (at: Vec3, axes: Axes) => ThingAt;
  /** Whether its two ends are alike, so that either may lead on its way up. */
  isAlike: boolean;
};

/** How far shut a hand is on what it has hold of. */
type Gripping = { grip: number };

/** How the left hand helps the right: what it has hold of, and the elbow it comes from, as the eye has that. */
type Help = Gripping & {
  to: (shown: ThingAt, looked: Looked) => Vec3;
  palm: Palm;
  elbow: Vec3;
};

/** How a hand takes one kind of find, holds it and lets it be seen. */
export type Hold = Raised &
  Gripping & {
    quads: (shown: ThingAt, looked: Looked, room: Room) => Quad[];
    help: Help | null;
  };

/** Where a thing just taken is pinched before the eyes. */
const BEFORE_EYES: Vec3 = [0.07, 0.004, -0.012];

/** The left hand's elbow as it helps from the side, and as it comes up mirroring the right. */
const HELPER_ELBOW: Vec3 = [0.05, -0.1, -0.05];
const [ELBOW_AHEAD, ELBOW_ASIDE, ELBOW_OVER] = RAISED_ELBOW;
const LEFT_ELBOW: Vec3 = [ELBOW_AHEAD, -ELBOW_ASIDE, ELBOW_OVER];

/** How far up its length from its tail a pen is pinched, of the whole. */
const PEN_GRIP = 0.22;

/** How far in from its edges a sheet is held, and how far under its middle. */
const SHEET_EDGE = 0.003;
const SHEET_LOW = 0.29 * SHEET_SIZE.long;
/** How far off a sheet is held up, and how much wider than it the screen is to be there for the hands. */
const SHEET_OFF = 0.062;
const SHEET_CLEAR = 0.012;
/** How far a sheet on the move bends between its two ends, in radians. */
const SAGS = 0.9;

/** The palm of a hand taking something from above. */
const DOWNWARD: Palm = () => [0, -1, 0];

/** `value`, or `most` of it either side of 0. */
const upTo = (most: number, value: number): number =>
  Math.min(most, Math.max(-most, value));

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

/** How a sheet is held: by its edges low down, one in each hand, square to the eye. */
function sheetHeld(view: View, scale: number, halfAcross: number): Hold {
  const { ahead, right, up } = view;
  const toEye = times(ahead, -1);
  const aside = SHEET_SIZE.wide / 2 - SHEET_EDGE;
  const off = Math.max(
    SHEET_OFF,
    (SHEET_SIZE.wide / 2 + SHEET_CLEAR) / halfAcross,
  );
  return {
    // By the edge nearest the shoulder, the thumb over it.
    takenBy: ({ centred, lengthwise, faceward }, shoulder) => {
      const to = minus(shoulder, centred);
      const across = turnedAbout(lengthwise, faceward, -Math.PI / 2);
      const [acrossBy, alongBy] = [
        upTo(aside, dot(to, across)),
        upTo(SHEET_SIZE.long / 2 - SHEET_EDGE, dot(to, lengthwise)),
      ];
      const out = plus(times(across, acrossBy), times(lengthwise, alongBy));
      return plus(centred, out);
    },
    raisedTo: [off, aside, -SHEET_LOW],
    grip: 1,
    palms: [
      (along) => palmFor(along, UP, 'right'),
      (along) => palmFor(along, toEye, 'right'),
    ],
    inPinch: (at) => {
      const toMiddle = plus(times(right, -aside), times(up, SHEET_LOW));
      return {
        centred: plus(at, times(toMiddle, scale)),
        lengthwise: up,
        faceward: toEye,
      };
    },
    isAlike: false,
    quads: (shown, { up: raised, down }, room) => {
      const bend = SAGS * (Math.sin(Math.PI * raised) + down);
      const facets = sheetFacets(shown, scale, room, bend);
      return [
        ...facets.map((facet): Quad => ({ ...facet, surface: 'paper' })),
        ...sheetBack(facets),
      ];
    },
    help: {
      to: ({ centred, lengthwise, faceward }) => {
        const leftward = turnedAbout(lengthwise, faceward, Math.PI / 2);
        const out = plus(times(leftward, aside), times(lengthwise, -SHEET_LOW));
        return plus(centred, times(out, scale));
      },
      palm: (along) => palmFor(along, toEye, 'left'),
      grip: 1,
      elbow: LEFT_ELBOW,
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
 * How `find` is held by a body at `scale` that sees by `view`, on a screen that
 * shows `halfAcross` to each side per unit ahead.
 */
export function holdOf(
  find: Takeable,
  view: View,
  scale: number,
  halfAcross: number,
): Hold {
  if (find.as === 'sheet') return sheetHeld(view, scale, halfAcross);
  if (find.as === 'pen') return penHeld(find, view, scale);
  return find.as === 'matches'
    ? matchHeld(view, scale)
    : boxHeld(find, view, scale);
}
