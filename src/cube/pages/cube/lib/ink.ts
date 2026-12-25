import type { Ranged, Sized, WithWidth } from '@/kernel/shared/typings';

import { clamp, clamp01, lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Drawing,
  type Inked,
  JOTTED_ON,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import type { Pen } from '@/cube/shared/lettering';
import { cssRgb, hex, type Rgb } from '@/cube/shared/lib/colour';

import { SLOWEST, TOLERANCE } from './pen';
import { SHEET_TONE } from './sheet-paper';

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

/** Cells to a side of the paper's tooth, which repeats past them. */
const TEETH = 64;
/** A cell's side, in the sheet's units. */
const TOOTH = 2.4;

const Ink = roll.struct({
  /** How high the paper stands, cell by cell: the ball inks the high ones first. */
  tooth: roll.table(
    {
      slots: TEETH * TEETH,
      slotOf: ({ x, y }: Point) =>
        (Math.floor(y / TOOTH) % TEETH) * TEETH +
        (Math.floor(x / TOOTH) % TEETH),
      segmentsAt: (slot) => `${slot % TEETH}/${Math.floor(slot / TEETH)}`,
    },
    roll.uniform(0, 1),
  ),
  /** What the ball does at a point a stroke goes through. */
  at: roll.over(
    roll.key({ x: roll.int, y: roll.int }),
    roll.struct({
      /** How much ink it brings round. */
      flow: roll.normal(),
      /** Whether it lets go of a drop, and how big. */
      drop: roll.uniform(0, 1),
      size: roll.uniform(0.5, 0.72),
    }),
  ),
});

const word = pathHash('0');
const rolled = rollWith(Ink, (path) => word(`cube/ink/${path}`));

/** The line's width in the sheet's units, under a slow pen and under a fast one. */
const WIDE = { slow: 5, fast: 3.3 };
/** The least a fast line is wide in pixels, as long as that makes it no more than `BOLDEST` times its own width. */
const THINNEST = 0.8;
const BOLDEST = 3;
/** The spacing of points past which a pen goes no faster. */
const FASTEST = 110;
/** The share of a line's points a drop is left at, at the slowest. */
const DROPS = 0.05;
/** The most places a line is drawn through from one point to the next, however far apart. */
const MOST_PLACES = 40;

/** How much of the paper shows through an ink at its thinnest. */
const SHOWS = 0.42;
/** How much of its own light an ink keeps at its thickest. */
const KEEPS = 0.6;
/** The tones an ink is laid in; tone 0 leaves the paper bare. */
const TONES = 8;
/** How far from the thinnest tone to the thickest an ink is of its own colour. */
const OWN = 0.75;

const mixed = (a: Rgb, b: Rgb, share: number): Rgb => [
  lerp(a[0], b[0], share),
  lerp(a[1], b[1], share),
  lerp(a[2], b[2], share),
];

/** The colours of `ink`, tone by tone, from its thinnest on the paper to its thickest. */
function tonesOf({ ink }: Inked): string[] {
  const own = hex(ink);
  const thin = mixed(own, SHEET_TONE, SHOWS);
  const thick = mixed([0, 0, 0], own, KEEPS);
  return Array.from({ length: TONES + 1 }, (_, tone) => {
    const share = tone / TONES;
    return cssRgb(
      share < OWN
        ? mixed(thin, own, share / OWN)
        : mixed(own, thick, (share - OWN) / (1 - OWN)),
    );
  });
}

/**
 * The passes a line is made of, each a share of its width across and off its
 * middle: the ball's whole track, then the threads its ink gathers in, darker.
 */
const THREADS = [
  { across: 1, off: 0, dark: 0.55, bite: 0.4 },
  { across: 0.46, off: -0.25, dark: 0.88, bite: 1 },
  { across: 0.4, off: 0.28, dark: 1, bite: 0.8 },
];

/** A place of the line: where, which way is across it, and how wide and how full of ink it is. */
type Place = Point &
  WithWidth & {
    acrossX: number;
    acrossY: number;
    haste: number;
    flow: number;
  };

/** Which of `stroke`'s points is its last, the first being 0. */
export const lastPoint = ({ points }: Stroke): number => points.length / 2 - 1;

/** The points of a stroke, one after another, each a new place. */
const placesOf = ({ points }: Stroke): Point[] =>
  Array.from({ length: points.length / 2 }, (_, i) => ({
    x: points[i * 2] ?? 0,
    y: points[i * 2 + 1] ?? 0,
  })).filter(
    ({ x, y }, i, all) => i === 0 || x !== all[i - 1]?.x || y !== all[i - 1]?.y,
  );

const length = ({ x, y }: Point): number => Math.hypot(x, y);
const way = (a: Point, b: Point): Point => ({ x: b.x - a.x, y: b.y - a.y });

/** How far apart point `i` of `points` and the next are; null past the ends. */
function spacing(points: readonly Point[], i: number): number | null {
  const [a, b] = [points[i], points[i + 1]];
  if (a === undefined || b === undefined) return null;
  const own = length(way(a, b));
  // The last stretch is cut short by the pen lifting, not by its slowing.
  return i > 0 && i + 2 === points.length
    ? Math.max(own, spacing(points, i - 1) ?? 0)
    : own;
}

/** How fast the pen went at point `i` of `points`, 0 to 1, by how far from it those beside it are. */
function hasteAt(points: readonly Point[], i: number): number {
  const after = spacing(points, i);
  const before = spacing(points, i - 1) ?? after ?? 0;
  const mean = (before + (after ?? before)) / 2;
  return clamp01(
    Math.log(Math.max(mean, SLOWEST) / SLOWEST) / Math.log(FASTEST / SLOWEST),
  );
}

/** Which way the line goes through point `i` of `points`: as those beside it lie, the nearer telling more. */
function headingAt(points: readonly Point[], i: number): Point {
  const [last, here, next] = [points[i - 1], points[i], points[i + 1]];
  const came = last && here ? way(last, here) : null;
  const goes = here && next ? way(here, next) : null;
  const [a, b] = [came ?? goes, goes ?? came];
  if (a === null || b === null) return { x: 0, y: 0 };
  const [far, near] = [length(a), length(b)];
  return {
    x: ((a.x / far) * near + (b.x / near) * far) / (far + near),
    y: ((a.y / far) * near + (b.y / near) * far) / (far + near),
  };
}

/**
 * `heading` as a stretch along `chord` takes it, in lengths of it. The pen left
 * no bend out of a stretch that strays far from its chord, so a heading that
 * would is a corner's, and the more so the less it turns the line.
 */
function heldTo(heading: Point, chord: Point): Point {
  const long = length(chord);
  const along = (heading.x * chord.x + heading.y * chord.y) / long;
  const askew = (heading.y * chord.x - heading.x * chord.y) / long;
  const held = Math.min(1, (8 * TOLERANCE) / (Math.abs(askew) * long)) ** 2;
  const [on, off] = [1 - (1 - along) * held, askew * held];
  return {
    x: chord.x * on - chord.y * off,
    y: chord.y * on + chord.x * off,
  };
}

/** How a line is laid: the longest `hop` from one of its places to the next, and how many times its own width it is. */
type Laid = { hop: number; bold: number };

/** The places of the line from point `i` of `points` to the next. */
function placesFrom(
  points: readonly Point[],
  i: number,
  { hop, bold }: Laid,
): Place[] {
  const [a, b] = [points[i], points[i + 1]];
  if (a === undefined || b === undefined) return [];
  const chord = way(a, b);
  const out = heldTo(headingAt(points, i), chord);
  const into = heldTo(headingAt(points, i + 1), chord);
  const haste = [hasteAt(points, i), hasteAt(points, i + 1)] as const;
  const flow = [rolled.at.at(a).flow, rolled.at.at(b).flow] as const;
  const lifts = i + 2 === points.length ? haste[1] : 0;
  const steps = Math.min(MOST_PLACES, Math.ceil(length(chord) / hop));
  return Array.from({ length: steps + 1 }, (_, k): Place => {
    const t = k / steps;
    const s = 1 - t;
    // Hermite's curve, and its slope.
    const along = (from: number, to: number, m: number, n: number): number =>
      from * (1 + 2 * t) * s * s +
      to * t * t * (3 - 2 * t) +
      m * t * s * s -
      n * t * t * s;
    const slope = (from: number, to: number, m: number, n: number): number =>
      6 * t * s * (to - from) + m * s * (1 - 3 * t) + n * t * (3 * t - 2);
    const dx = slope(a.x, b.x, out.x, into.x);
    const dy = slope(a.y, b.y, out.y, into.y);
    const per = Math.hypot(dx, dy) || 1;
    const fast = lerp(haste[0], haste[1], t);
    const full = lerp(flow[0], flow[1], t);
    return {
      x: along(a.x, b.x, out.x, into.x),
      y: along(a.y, b.y, out.y, into.y),
      acrossX: -dy / per,
      acrossY: dx / per,
      width:
        bold *
        lerp(WIDE.slow, WIDE.fast, fast) *
        (1 + 0.05 * full) *
        (1 - 0.5 * lifts * t),
      haste: clamp01(fast + 0.4 * lifts * t),
      flow: full,
    };
  });
}

const dot = (context: Inking, { x, y }: Point, wide: number): void => {
  context.beginPath();
  context.arc(x, y, wide / 2, 0, 2 * Math.PI);
  context.fill();
};

/** The place `off` of the line's width to the side of `place`. */
const aside = (
  { x, y, acrossX, acrossY, width }: Place,
  off: number,
): Point => ({
  x: x + acrossX * width * off,
  y: y + acrossY * width * off,
});

/** One thread of the line through `places`: a path for each run of one tone and width, and none where it leaves the paper bare. */
function inkThread(
  context: Inking,
  places: readonly Place[],
  tones: readonly string[],
  { across, off, dark, bite }: (typeof THREADS)[number],
): void {
  let tone = 0;
  let wide = 0;
  for (const [k, from] of places.entries()) {
    const next = places[k + 1];
    if (next === undefined) break;
    const { haste, flow, width } = from;
    const to = aside(next, off);
    const tooth = rolled.tooth.at({
      x: Math.max(to.x, 0),
      y: Math.max(to.y, 0),
    });
    const share =
      dark -
      0.3 * haste +
      0.07 * flow -
      (1 - tooth) * bite * (0.16 + 0.5 * haste * haste);
    const toneHere = Math.round(clamp01(share) * TONES);
    const wideHere = Math.round(width * across * 5) / 5;
    if (toneHere !== tone || wideHere !== wide) {
      if (tone > 0) context.stroke();
      tone = toneHere;
      wide = wideHere;
      const start = aside(from, off);
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineWidth = wide;
      context.strokeStyle = tones[tone] ?? '';
    }
    context.lineTo(to.x, to.y);
  }
  if (tone > 0) context.stroke();
}

/**
 * Inks the part of `stroke` from its point `from` to its point `to`, with what
 * the ball leaves at those points, on a context `inUnits` has set.
 */
function inkPart(
  context: Inking,
  stroke: Stroke,
  { from, to }: Ranged,
  laid: Laid,
): void {
  const ball = WIDE.slow * laid.bold;
  const points = placesOf(stroke);
  const tones = tonesOf(stroke);
  const [first] = points;
  context.fillStyle = tones.at(-1) ?? '';
  if (from === 0 && first !== undefined) {
    // The ball put down, and rolling from there.
    const { size } = rolled.at.at(first);
    const rests = points.length === 1 ? 1.9 : 1.55 - hasteAt(points, 0);
    dot(context, first, ball * size * rests);
  }
  for (let i = from; i < to; i += 1) {
    const places = placesFrom(points, i, laid);
    for (const thread of THREADS) inkThread(context, places, tones, thread);
    const end = places.at(-1);
    const point = points[i + 1];
    if (end === undefined || point === undefined) continue;
    const { drop, size } = rolled.at.at(point);
    if (drop < DROPS * (1 - end.haste)) dot(context, end, ball * size * 2);
  }
}

/** Runs `ink` on `context`, `width` by `height` pixels, set to the sheet's units and to one stroke over another. */
function inUnits(
  context: Inking,
  { width, height }: Sized,
  ink: (laid: Laid) => void,
): void {
  const unit = width / JOTTED_ON.wide;
  const bold = clamp(THINNEST / (WIDE.fast * unit), 1, BOLDEST);
  context.save();
  context.scale(unit, height / JOTTED_ON.tall);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  // One ink twice is no darker, so a line's parts show no joins; where two
  // cross, each takes out the light the other let by, whichever is on top.
  context.globalCompositeOperation = 'darken';
  ink({ hop: Math.max(2, 1.25 / unit), bold });
  context.restore();
}

/**
 * Draws `drawing` in ballpoint, each stroke in its own ink, over a canvas
 * `width` by `height` pixels, whatever of the paper is there showing through:
 * the faster the pen went, the farther apart its points and the thinner the
 * line. On a canvas so small that a line would be lost, it is wider than the
 * pen left it.
 */
export function drawInk(context: Inking, drawing: Drawing, sized: Sized): void {
  inUnits(context, sized, (laid) => {
    for (const stroke of drawing) {
      inkPart(context, stroke, { from: 0, to: lastPoint(stroke) }, laid);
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
  inUnits(context, sized, (laid) => {
    inkPart(context, stroke, part, laid);
  });
}
