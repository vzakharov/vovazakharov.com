import {
  type Canvas,
  canvasOf,
  clamp,
  edgesOf,
  inkAt,
  type Span,
} from '../../canvas';
import { FACE, INK } from '../../colour';
import { standing } from '../model/tongue';
import { type Node, type Script, strokesOf } from './strokes';

export const PENS = ['round', 'square', 'diamond'] as const;
type Pen = (typeof PENS)[number];

/** What the letters' tops and feet stand along. */
export const STANCES = [
  'flat',
  'arch',
  'bulge',
  'wedge',
  'bow',
  'wave',
  'crawl',
] as const;
type Stance = (typeof STANCES)[number];

/** What the letters' faces are done in. */
export const FILLS = [
  'fade',
  'bands',
  'inline',
  'chisel',
  'checks',
  'split',
] as const;
type Fill = (typeof FILLS)[number];

/** How a maker's sign painter does a name. */
export type Lettering = Script & {
  pen: Pen;
  /** Half a stroke's width, in squares of the letters' net, down and across. */
  stem: number;
  bar: number;
  lean: number;
  stance: Stance;
  fill: Fill;
  /** The line round the letters, in dots. */
  rim: number;
  /** How many dots back the letters go, and which way. */
  depth: number;
  across: number;
  down: number;
  /** Whether no more than the edges of it all are drawn. */
  isWire: boolean;
};

type Placed = { strokes: readonly Node[][]; from: number; wide: number };

/** The letters of `line` side by side, and how wide they are together, in squares of the net. */
function typeset(
  line: string,
  lettering: Lettering,
): { letters: Placed[]; long: number } {
  const { stem } = lettering;
  const letters: Placed[] = [];
  let at = 0;
  for (const letter of standing(line, lettering.tongue)) {
    const strokes = strokesOf(letter, lettering);
    if (strokes.length === 0) {
      at += 2.6;
      continue;
    }
    const across = strokes.flat().map(([x]) => x);
    const [least, most] = [Math.min(...across), Math.max(...across)];
    const wide = most - least + stem * 2;
    letters.push({
      strokes: strokes.map((stroke) =>
        stroke.map(([x, y]): Node => [x - least + stem, y]),
      ),
      from: at,
      wide,
    });
    at += wide + 0.55;
  }
  return { letters, long: Math.max(1, at - 0.55) };
}

/** Where the letters' tops and feet are at `share` of the way along, as shares of the sign's height. */
function envelope(stance: Stance, share: number): readonly [number, number] {
  const aside = Math.abs(share * 2 - 1);
  switch (stance) {
    case 'flat':
    case 'crawl': {
      return [0, 1];
    }
    case 'arch': {
      return [0.42 * aside * aside, 1];
    }
    case 'bulge': {
      return [0.22 * aside * aside, 1 - 0.22 * aside * aside];
    }
    case 'wedge': {
      return [0.4 * share, 1 - 0.06 * share];
    }
    case 'bow': {
      return [0.3 * (1 - aside * aside), 1];
    }
    case 'wave': {
      const sway = 0.09 * Math.sin(share * 2 * Math.PI);
      return [0.09 + sway, 0.91 + sway];
    }
    default: {
      throw new TypeError(`Not a stance: ${String(stance satisfies never)}`);
    }
  }
}

/** How far a point is from the letter's strokes, 1 being their edge, and whether that is up and to the left. */
function reach(
  { strokes }: Placed,
  x: number,
  y: number,
  { pen, stem, bar }: Lettering,
): readonly [number, boolean] {
  let best = Number.POSITIVE_INFINITY;
  let isLit = false;
  for (const stroke of strokes) {
    for (const [n, to] of stroke.entries()) {
      const from = stroke[n - 1] ?? (stroke.length === 1 ? to : undefined);
      if (from === undefined) continue;
      const [fx, fy] = [from[0] / stem, from[1] / bar];
      const [dx, dy] = [to[0] / stem - fx, to[1] / bar - fy];
      const [px, py] = [x / stem - fx, y / bar - fy];
      const long = dx * dx + dy * dy;
      const along = long === 0 ? 0 : clamp((px * dx + py * dy) / long);
      const [gx, gy] = [px - dx * along, py - dy * along];
      const [ax, ay] = [Math.abs(gx), Math.abs(gy)];
      const far = {
        round: Math.hypot(gx, gy),
        square: Math.max(ax, ay),
        diamond: Math.max(ax, ay, (ax + ay) * 0.72),
      }[pen];
      if (far < best) {
        best = far;
        isLit = gx + gy < 0;
      }
    }
  }
  return [best, isLit];
}

/** The ink of a letter's face `far` from its strokes' middle and `down` it. */
function faceInk(
  fill: Fill,
  far: number,
  isLit: boolean,
  down: number,
  x: number,
  y: number,
): number {
  const shade = INK.logo + Math.floor(clamp(down, 0, 0.999) * FACE);
  switch (fill) {
    case 'fade': {
      return shade;
    }
    case 'bands': {
      const band = (down * 7) % 1;
      return band > 0.92 - down * 0.5 ? INK.black : shade;
    }
    case 'inline': {
      return far < 0.34 ? INK.gleam : shade;
    }
    case 'chisel': {
      if (far < 0.42) return shade;
      return isLit ? INK.logo : INK.logo + FACE - 1;
    }
    case 'checks': {
      const isOdd = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 1;
      return isOdd ? INK.logo + 1 : INK.logo + FACE - 2;
    }
    case 'split': {
      return down < 0.5 ? INK.logo + 1 : INK.logo + FACE - 2;
    }
    default: {
      throw new TypeError(`Not a fill: ${String(fill satisfies never)}`);
    }
  }
}

/** Which part of a sign a dot is of: nothing, a face, or a side. */
const partOf = (ink: number): number =>
  ink === 0 || ink === INK.black ? 0 : ink === INK.side ? 1 : 2;

/** How much wider than tall, at most, a square of the net is stretched to fill a sign. */
const WIDEST = 1.7;

/**
 * `lines` as a sign that fills `span`, or as much of its width as letters of
 * that height want: the letters' inks, their rim's and their side's.
 */
export function logoOf(
  lines: readonly string[],
  { wide, tall }: Span,
  lettering: Lettering,
): Canvas {
  const { rim, depth, across, down, lean, stance, fill, stem, bar, isWire } =
    lettering;
  const [backX, backY] = [Math.abs(across) * depth, Math.abs(down) * depth];
  const canvas = canvasOf(wide, tall);
  const faces = canvasOf(wide, tall);
  const room = {
    wide: wide - rim * 2 - backX - 2,
    tall: tall - rim * 2 - backY - 2,
  };
  const originX = 1 + rim + (across < 0 ? backX : 0);
  const originY = 1 + rim + (down < 0 ? backY : 0);
  const gap = lines.length > 1 ? Math.max(3, rim + 2) : 0;
  const lineTall = (room.tall - gap * (lines.length - 1)) / lines.length;
  const deep = 6 + bar * 2;
  const signs = lines.map((line) => typeset(line, lettering));
  for (const [nth, { letters, long }] of signs.entries()) {
    const slant = lean * deep;
    const scale = Math.min(
      room.wide / (long + Math.abs(slant)),
      (lineTall / deep) * WIDEST,
    );
    const left = originX + (room.wide - (long + Math.abs(slant)) * scale) / 2;
    const top = originY + nth * (lineTall + gap);
    const edge = 1 + rim / (Math.min(stem, bar) * scale);
    for (let y = Math.floor(top - rim); y < top + lineTall + rim; y += 1) {
      for (let x = 0; x < wide; x += 1) {
        const share = clamp((x - originX) / room.wide);
        const [head, foot] = envelope(stance, share);
        const from = top + head * lineTall;
        const v = (y + 0.5 - from) / ((foot - head) * lineTall);
        const middle = originX + room.wide / 2;
        const narrow = stance === 'crawl' ? 0.62 + 0.38 * v : 1;
        const flat = middle + (x + 0.5 - middle) / Math.max(0.3, narrow);
        const u =
          (flat - left) / scale - (lean > 0 ? (1 - v) * slant : -v * slant);
        let [far, isLit]: readonly [number, boolean] = [9, false];
        for (const letter of letters) {
          if (u < letter.from - 0.6 || u > letter.from + letter.wide + 0.6) {
            continue;
          }
          const [next, lit] = reach(
            letter,
            u - letter.from,
            v * deep - bar,
            lettering,
          );
          if (next < far) [far, isLit] = [next, lit];
        }
        if (far <= 1) {
          faces.dots[y * wide + x] = faceInk(
            isWire ? 'fade' : fill,
            far,
            isLit,
            v,
            x,
            y,
          );
        } else if (far <= edge) faces.dots[y * wide + x] = INK.rim;
      }
    }
  }
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      let ink = faces.dots[y * wide + x] ?? 0;
      for (let back = 1; back <= depth && ink === 0; back += 1) {
        const before = inkAt(faces, x - across * back, y - down * back);
        if (before !== 0) ink = back === depth ? INK.black : INK.side;
      }
      canvas.dots[y * wide + x] = ink;
    }
  }
  return isWire ? edgesOf(canvas, partOf) : canvas;
}
