import {
  blended,
  dot,
  minus,
  plus,
  SHEET_SIZE,
  SHEET_TACK,
  type SheetCut,
  type ThingAt,
  times,
  turnedAbout,
  UP,
  type Vec3,
  type WhichHand,
  WHOLE_SHEET,
} from '@/cube/entities/world';

import type { View } from '../../../body';
import { palmFor } from '../../hold';
import { type Hold, LEFT_ELBOW, type Looked } from './hold';

/** How far in from its edges a sheet is held, and how far under its middle, of its length. */
const EDGE = 0.003;
const LOW = 0.29;
const ASIDE = SHEET_SIZE.wide / 2 - EDGE;
/** How far off a sheet just taken is held up, and how much wider than it the screen is to be there for the hands. */
const OFF = 0.062;
const CLEAR = 0.012;
/** How far a sheet on the move bends between its two ends, and one laid flat on its way over or halfway to a wall, in radians. */
const SAGS = 0.9;
const DROOPS = 0.5;

/** `value`, or `most` of it either side of 0. */
const upTo = (most: number, value: number): number =>
  Math.min(most, Math.max(-most, value));

/** How far up its own length from its middle a sheet `cut` so and `turned` so far over is held: always low, as the eye has it. */
const heldUp = (turned: number, { tall }: SheetCut): number =>
  -LOW * tall * Math.cos(2 * Math.PI * turned);

/** Where a hand at a sheet's right edge, or its left, has one `cut` so that is `shown`, `turned` so far over. */
export function edgeOf(
  { centred, lengthwise, faceward }: ThingAt,
  side: WhichHand,
  turned: number,
  scale: number,
  cut = WHOLE_SHEET,
): Vec3 {
  const outward = turnedAbout(
    lengthwise,
    faceward,
    ((side === 'right' ? -1 : 1) * Math.PI) / 2,
  );
  const up = heldUp(turned, cut);
  const out = plus(times(outward, ASIDE), times(lengthwise, up));
  return plus(centred, times(out, scale));
}

/** Where the pin goes through a sheet that is `shown`. */
export const tackOf = ({ centred, lengthwise }: ThingAt, scale: number): Vec3 =>
  plus(
    centred,
    times(
      lengthwise,
      scale * (SHEET_SIZE.long / 2 - SHEET_TACK.down * SHEET_SIZE.wide),
    ),
  );

/**
 * How a sheet `cut` so is held: by its edges low down, one in each hand, square
 * to the eye, and turned over between them, its head away from the eye and down.
 */
export function sheetHeld(
  view: View,
  scale: number,
  halfAcross: number,
  at: Vec3 | null,
  { turned, placed }: Looked,
  cut = WHOLE_SHEET,
): Hold {
  const { ahead, right, up } = view;
  const toEye = times(ahead, -1);
  const angle = 2 * Math.PI * turned;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const off = Math.max(OFF, (SHEET_SIZE.wide / 2 + CLEAR) / halfAcross);
  const middle = blended([off, 0, 0], at ?? [off, 0, 0], placed);
  const held = heldUp(turned, cut);
  /** Where that is, as the eye has it: ahead, then up. */
  const [forth, over] = [held * sin, held * cos];
  return {
    // By the edge nearest the shoulder, the thumb over it.
    takenBy: ({ centred, lengthwise, faceward }, shoulder) => {
      const to = minus(shoulder, centred);
      const across = turnedAbout(lengthwise, faceward, -Math.PI / 2);
      const [acrossBy, alongBy] = [
        upTo(ASIDE, dot(to, across)),
        upTo(cut.tall / 2 - EDGE, dot(to, lengthwise)),
      ];
      const out = plus(times(across, acrossBy), times(lengthwise, alongBy));
      return plus(centred, out);
    },
    raisedTo: plus(middle, [forth, ASIDE, over]),
    grip: 1,
    palms: [
      (along) => palmFor(along, UP, 'right'),
      (along) => palmFor(along, toEye, 'right'),
    ],
    inPinch: (by) => {
      const lengthwise = plus(times(up, cos), times(ahead, sin));
      const toMiddle = plus(times(right, -ASIDE), times(lengthwise, -held));
      return {
        centred: plus(by, times(toMiddle, scale)),
        lengthwise,
        faceward: plus(times(toEye, cos), times(up, sin)),
      };
    },
    isAlike: false,
    quads: () => [],
    help: {
      to: (shown) => edgeOf(shown, 'left', turned, scale, cut),
      palm: (along) => palmFor(along, toEye, 'left'),
      grip: 1,
      elbow: LEFT_ELBOW,
    },
  };
}

/** The radians a sheet `looked` at so bends by, `out` of the way to the wall it is to hang on. */
export const bendOf = ({ up, down, turned }: Looked, out = 0): number =>
  SAGS * (Math.sin(Math.PI * up) + down) +
  DROOPS * (Math.sin(2 * Math.PI * turned) + Math.sin(Math.PI * out));
