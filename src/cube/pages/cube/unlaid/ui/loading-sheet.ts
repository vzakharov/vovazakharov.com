import type { WithText } from '@/kernel/shared/typings';

import {
  BOARD_NIB,
  LATIN,
  measure,
  paintStrokes,
  strokes,
} from '@/cube/shared/lettering';
import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { cubeMark, MARK_INKS } from '@/cube/entities/label';

import { glitchOf, SHEET_FRAMES } from '../lib/glitches';

/** A frame's size in pixels: a room's side from its floor to its ceiling. */
const WIDE = 768;
const TALL = Math.round(WIDE * CEILING_HEIGHT);

const css = (ink: number): string => `#${ink.toString(16).padStart(6, '0')}`;

const INKS = {
  ground: css(MARK_INKS.side),
  grey: css(MARK_INKS.floors),
  light: css(MARK_INKS.lines),
};

/** The lines of it: what each says, how high its capitals are and where its foot is, in pixels. */
const SAYS = {
  loading: { text: 'LOADING YOUR EXPERIENCE', cap: 33, foot: 118 },
  pardon: { text: 'PARDON THE INCONVENIENCE', cap: 22, foot: 222 },
  signed: { text: '– YOUR FRIENDS AT CUBEWORKS', cap: 16, foot: 304 },
} as const;

/** The mark after who signed it: half its side, and how far off the name is. */
const MARK = { half: 15, off: 12 };

/** The bar of how much is loaded, as long as what is said over it. */
const BAR = { top: 146, tall: 20, edge: 4 };

const canvasOf = (tall: number) => {
  const canvas = new OffscreenCanvas(WIDE, tall);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a sheet on');
  return { canvas, context };
};

type Context = ReturnType<typeof canvasOf>['context'];

function write(
  context: Context,
  { text, cap, foot }: (typeof SAYS)[keyof typeof SAYS],
  left: number,
): void {
  paintStrokes(context, strokes(text, LATIN), {
    leftPixel: left,
    baseline: foot,
    pixelsPerUnit: cap,
    nibPixels: cap * BOARD_NIB,
    inkColour: INKS.light,
  });
}

type Lettered = WithText & { cap: number };

const wideOf = ({ text, cap }: Lettered): number => measure(text, LATIN) * cap;

/** The cube's mark, its middle at `x` and `y`. */
function drawMark(context: Context, x: number, y: number): void {
  const mark = cubeMark([0, 0], MARK.half);
  for (const part of ['side', 'floors', 'lines'] as const) {
    context.fillStyle = css(MARK_INKS[part]);
    for (const patch of mark[part]) {
      context.beginPath();
      for (const [along, up] of patch) context.lineTo(x + along, y - up);
      context.fill();
    }
  }
  context.strokeStyle = INKS.light;
  context.lineWidth = 1.5;
  const { half } = MARK;
  context.strokeRect(x - half, y - half, 2 * half, 2 * half);
}

/** All the sheet says, the bar filled to `share`. */
function drawWhole(context: Context, share: number): void {
  context.fillStyle = INKS.ground;
  context.fillRect(0, 0, WIDE, TALL);
  const { loading, pardon, signed } = SAYS;
  for (const line of [loading, pardon]) {
    write(context, line, (WIDE - wideOf(line)) / 2);
  }
  const wide = wideOf(loading);
  const left = (WIDE - wide) / 2;
  const signedTo = left + wide - 2 * MARK.half;
  write(context, signed, signedTo - MARK.off - wideOf(signed));
  drawMark(context, signedTo + MARK.half, signed.foot - signed.cap / 2);
  const { top, tall, edge } = BAR;
  context.strokeStyle = INKS.grey;
  context.lineWidth = edge;
  context.strokeRect(left, top, wide, tall);
  context.fillStyle = INKS.light;
  context.fillRect(
    left + edge,
    top + edge,
    (wide - 2 * edge) * share,
    tall - 2 * edge,
  );
}

/** What is left of `drawn` in one of its colours. */
function tinted(drawn: OffscreenCanvas, colour: string): OffscreenCanvas {
  const { canvas, context } = canvasOf(TALL);
  context.drawImage(drawn, 0, 0);
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = colour;
  context.fillRect(0, 0, WIDE, TALL);
  return canvas;
}

/**
 * Every frame of the sheet, one under another: whole, then as `glitchOf` breaks
 * it, torn across, its red parted from the rest and crumbs of it elsewhere.
 */
export function drawLoading(): OffscreenCanvas {
  const { canvas, context } = canvasOf(SHEET_FRAMES * TALL);
  context.fillStyle = INKS.ground;
  context.fillRect(0, 0, WIDE, SHEET_FRAMES * TALL);
  for (let frame = 0; frame < SHEET_FRAMES; frame += 1) {
    const { parted, loaded, strips, crumbs } = glitchOf(frame);
    const whole = canvasOf(TALL);
    drawWhole(whole.context, loaded);
    const colours = [
      { drawn: tinted(whole.canvas, '#f00'), off: -parted },
      { drawn: tinted(whole.canvas, '#0ff'), off: parted },
    ];
    const head = frame * TALL;
    context.globalCompositeOperation = 'lighten';
    let from = 0;
    for (const { tall, by } of strips) {
      const [top, high] = [from * TALL, tall * TALL];
      for (const { drawn, off } of colours) {
        context.drawImage(
          drawn,
          0,
          top,
          WIDE,
          high,
          (by + off) * WIDE,
          head + top,
          WIDE,
          high,
        );
      }
      from += tall;
    }
    context.globalCompositeOperation = 'source-over';
    for (const [nth, { across, down, wide, tall }] of crumbs.entries()) {
      context.fillStyle = nth % 2 === 0 ? INKS.light : INKS.grey;
      context.fillRect(
        across * WIDE,
        head + Math.min(down, 1 - tall) * TALL,
        wide * WIDE,
        tall * TALL,
      );
    }
  }
  return canvas;
}
