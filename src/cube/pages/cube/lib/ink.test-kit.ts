import {
  type Drawing,
  JOTTED_ON,
  type PenKind,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import { hex, linear, luminance, type Rgb } from '@/cube/shared/lib/colour';

import { drawInk, type Inking } from './ink';
import { SHEET_TONE } from './sheet-paper';

/** A canvas `share` of a pixel to the sheet's unit. */
export const sheetOf = (share: number) => ({
  width: JOTTED_ON.wide * share,
  height: JOTTED_ON.tall * share,
});
export const FULL = sheetOf(1);

/** A line drawn: how wide, in what tone, how that stands against the sheet, and how long it is in all. */
type Line = { wide: number; tone: Rgb; stands: number; long: number };

/** `colour`, a CSS one, by its channels. */
const rgbOf = (colour: string): Rgb =>
  hex(Number.parseInt(colour.slice(1), 16));

/** How `colour`, a CSS one, stands against the sheet, as WCAG counts contrast. */
export const contrast = (colour: string): number =>
  (luminance(SHEET_TONE) + 0.05) / (luminance(rgbOf(colour)) + 0.05);

/** `rgb` in Oklab, where two colours are as far apart as they look to be. */
function oklab(rgb: Rgb): Rgb {
  const [r, g, b] = linear(rgb);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
}

/** How far apart `a` and `b` look, black and white being 1 apart, and 0.02 the least an eye tells. */
export function gapOf(a: Rgb, b: Rgb): number {
  const [c, d] = [oklab(a), oklab(b)];
  return Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
}

/** A context that keeps what it is told to draw: each path with the ink and the width it is drawn in. */
export function noted() {
  const marks: string[] = [];
  const lines: Line[] = [];
  const tones = new Set<string>();
  const blends = new Set<string>();
  const scales: number[][] = [];
  let path: string[] = [];
  let long = 0;
  let last = { x: 0, y: 0 };
  const context: Inking = {
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    strokeStyle: '',
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    save: () => {
      path = [];
    },
    restore: () => {
      path = [];
    },
    scale: (x, y) => {
      scales.push([x, y]);
    },
    beginPath: () => {
      path = [];
      long = 0;
    },
    moveTo: (x, y) => {
      path.push(`M${x},${y}`);
      last = { x, y };
    },
    lineTo: (x, y) => {
      path.push(`L${x},${y}`);
      long += Math.hypot(x - last.x, y - last.y);
      last = { x, y };
    },
    arc: (x, y, radius) => {
      path.push(`O${x},${y},${radius}`);
    },
    stroke: () => {
      const {
        lineWidth: wide,
        strokeStyle: tone,
        globalCompositeOperation: blend,
      } = context;
      if (typeof tone !== 'string') throw new TypeError('Ink is one colour');
      lines.push({ wide, tone: rgbOf(tone), stands: contrast(tone), long });
      tones.add(tone);
      blends.add(blend);
      marks.push(`${JSON.stringify(tone)} ${wide} ${path.join(' ')}`);
    },
    fill: () => {
      blends.add(context.globalCompositeOperation);
      marks.push(`${JSON.stringify(context.fillStyle)} ${path.join(' ')}`);
    },
  };
  return { context, marks, lines, tones, blends, scales };
}

/** What `drawing` is drawn with on a canvas of the size asked. */
export function inked(drawing: Drawing, sized = FULL) {
  const { context, ...drawn } = noted();
  drawInk(context, drawing, sized);
  return drawn;
}

export const marksOf = (drawing: Drawing, sized = FULL): string[] =>
  inked(drawing, sized).marks;

/** The mean width `stroke`'s lines are drawn in. */
export function widthOf(stroke: Stroke, sized = FULL): number {
  const { lines } = inked([stroke], sized);
  return lines.reduce((sum, { wide }) => sum + wide, 0) / lines.length;
}

/** The blue ballpoint's ink, which stands well against the sheet in any kind of pen. */
export const BLUE = 0x1f_29_6f;

/** A wave drawn with a pen of `kind`. */
export const waveIn = (kind: PenKind, ink = BLUE): Stroke => ({
  kind,
  ink,
  points: Array.from({ length: 24 }, (_, i) => [
    60 + i * 22,
    Math.round(400 + 60 * Math.sin(i / 2)),
  ]).flat(),
});

/** A straight stroke of a pen of `kind`, whose points are `apart`. */
export const straightIn = (kind: PenKind, apart: number): Stroke => ({
  kind,
  ink: BLUE,
  points: Array.from({ length: 6 }, (_, i) => [50 + i * apart, 200]).flat(),
});
