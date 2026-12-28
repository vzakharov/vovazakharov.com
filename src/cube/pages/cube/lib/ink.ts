import type { Ranged, Sized } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import {
  type Drawing,
  JOTTED_ON,
  type PenKind,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import type { Pen } from '@/cube/shared/lettering';

import {
  dabAt,
  draggedFrom,
  hasteAt,
  type Laid,
  placesFrom,
  placesOf,
} from './ink-line';
import { NIBS } from './ink-nibs';
import { inkRolls } from './ink-rolls';
import { inkSides, inkThreads, tonesOf } from './ink-threads';

/** What inking asks of a 2D canvas context, on or off screen. */
export type Inking = Pen &
  Pick<
    CanvasRenderingContext2D,
    | 'save'
    | 'restore'
    | 'scale'
    | 'arc'
    | 'fill'
    | 'fillStyle'
    | 'globalCompositeOperation'
  >;

/** The least a fast line is wide in pixels, as long as that makes it no more than `BOLDEST` times its own width. */
const THINNEST = 0.8;
const BOLDEST = 3;
/** The share of a ballpoint's points a drop is left at, at the slowest. */
const DROPS = 0.05;

/** Which of `stroke`'s points is its last, the first being 0. */
export const lastPoint = ({ points }: Stroke): number => points.length / 2 - 1;

const dot = (context: Inking, { x, y }: Point, wide: number): void => {
  context.beginPath();
  context.arc(x, y, wide / 2, 0, 2 * Math.PI);
  context.fill();
};

/** Rolls a ball through `points` from the one `from` to the one `to`, with what it leaves at them. */
function rollBall(
  context: Inking,
  points: readonly Point[],
  { from, to }: Ranged,
  laid: Laid,
  tones: readonly string[],
): void {
  const { nib, bold } = laid;
  const ball = nib.wide.slow * bold;
  const [first] = points;
  context.fillStyle = tones.at(-1) ?? '';
  if (from === 0 && first !== undefined) {
    // The ball put down, and rolling from there.
    const { size } = inkRolls.at.at(first);
    const rests = points.length === 1 ? 1.9 : 1.55 - hasteAt(points, 0);
    dot(context, first, ball * size * rests);
  }
  for (let i = from; i < to; i += 1) {
    const places = placesFrom(points, i, laid);
    inkThreads(context, places, nib, tones);
    const end = places.at(-1);
    const point = points[i + 1];
    if (end === undefined || point === undefined) continue;
    const { drop, size } = inkRolls.at.at(point);
    if (drop < DROPS * (1 - end.haste)) dot(context, end, ball * size * 2);
  }
}

/** Drags any other nib through `points` from the one `from` to the one `to`. */
function dragNib(
  context: Inking,
  points: readonly Point[],
  { from, to }: Ranged,
  laid: Laid,
  tones: readonly string[],
): void {
  const { nib } = laid;
  const [first] = points;
  if (points.length === 1 && first !== undefined) {
    const round = dabAt(first, laid);
    inkSides(context, { left: round, right: round }, nib, tones);
  }
  for (let i = from; i < to; i += 1) {
    inkSides(context, draggedFrom(points, i, laid), nib, tones);
  }
}

/** Inks the part of `stroke` from its point `from` to its point `to`, on a context `inUnits` has set. */
function inkPart(
  context: Inking,
  stroke: Stroke,
  part: Ranged,
  laidBy: (kind: PenKind) => Laid,
): void {
  const laid = laidBy(stroke.kind);
  const ink = laid.nib.grain === null ? rollBall : dragNib;
  ink(context, placesOf(stroke), part, laid, tonesOf(stroke, laid.nib));
}

/** Runs `ink` on `context`, `width` by `height` pixels, set to the sheet's units and to one stroke over another. */
function inUnits(
  context: Inking,
  { width, height }: Sized,
  ink: (laidBy: (kind: PenKind) => Laid) => void,
): void {
  const unit = width / JOTTED_ON.wide;
  context.save();
  context.scale(unit, height / JOTTED_ON.tall);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  // One ink twice is no darker, so a line's parts show no joins; where two
  // cross, each takes out the light the other let by, whichever is on top.
  context.globalCompositeOperation = 'darken';
  ink((kind) => {
    const nib = NIBS[kind];
    const bold = clamp(THINNEST / (nib.wide.fast * unit), 1, BOLDEST);
    return { nib, hop: Math.max(nib.hop, 1.25 / unit), bold };
  });
  context.restore();
}

/**
 * Draws `drawing`, each stroke with its own kind of pen and in its own ink,
 * over a canvas `width` by `height` pixels, whatever of the paper is there
 * showing through: the faster the pen went, the farther apart its points and
 * the thinner the line. On a canvas so small that a line would be lost, it is
 * wider than the pen left it.
 */
export function drawInk(context: Inking, drawing: Drawing, sized: Sized): void {
  inUnits(context, sized, (laidBy) => {
    for (const stroke of drawing) {
      inkPart(context, stroke, { from: 0, to: lastPoint(stroke) }, laidBy);
    }
  });
}

/** How many points past its end a part of a stroke is drawn by. */
export const LOOKS_AHEAD = 2;

/**
 * Draws the part of `stroke` from its point `from` to its point `to`, as
 * `drawInk` does the whole. No point more than `LOOKS_AHEAD` past `to` tells
 * on it, so a stroke can be inked as it is drawn.
 */
export function drawPart(
  context: Inking,
  stroke: Stroke,
  part: Ranged,
  sized: Sized,
): void {
  inUnits(context, sized, (laidBy) => {
    inkPart(context, stroke, part, laidBy);
  });
}
