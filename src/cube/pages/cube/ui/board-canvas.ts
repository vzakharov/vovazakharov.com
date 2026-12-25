import {
  type Glyph,
  measure,
  paintStrokes,
  placedAt,
  type Polyline,
  scrawled,
  scriptOf,
  strokes,
} from '@/cube/shared/lettering';
import { cssRgb, type Rgb } from '@/cube/shared/lib/colour';

/** A board texture's width in pixels, and its height on a board twice as wide as tall. */
export const BOARD_WIDE = 512;
const HEIGHT = 256;
const BORDER = 14;
/** The nib's width, as a share of the capitals' height. */
export const BOARD_NIB = 0.15;

/** The pixels lettering keeps between, from the left and to the right. */
type Span = readonly [from: number, to: number];
const BETWEEN: Span = [3 * BORDER, BOARD_WIDE - 3 * BORDER];

/** A board being lettered: its canvas, and the ways colour goes on it. */
type Lettered = {
  canvas: OffscreenCanvas;
  /** Colours the board between the borders, `share` of its height down from the top. */
  fill: (colour: Rgb, share: number) => void;
  /** Colours a block `wide` by `tall` pixels, `left` and `top` from the board's corner. */
  block: (
    colour: Rgb,
    left: number,
    top: number,
    wide: number,
    tall: number,
  ) => void;
  /**
   * `lines`, `wide` em across, centred on `height` of the board and in `span`,
   * an em `cap` px or as few as fit them there.
   */
  ink: (
    lines: readonly Polyline[],
    wide: number,
    cap: number,
    colour: Rgb,
    height: number,
    span?: Span,
  ) => void;
  /**
   * `text` inked the same way, in the floor's script: after `lead` if given,
   * and scrawled in `hand` if given.
   */
  write: (
    text: string,
    cap: number,
    colour: Rgb,
    height: number,
    how?: { lead?: Glyph; hand?: number; span?: Span },
  ) => void;
};

/**
 * A blank board on floor `n` as a canvas to upload, `tall` pixels high:
 * `board` inside a border of `edge`, lettered in the floor's script. WebGPU
 * draws no text, so a canvas does it once per board.
 */
export function letteredBoard(
  n: number,
  board: Rgb,
  edge: Rgb,
  tall = HEIGHT,
): Lettered {
  const canvas = new OffscreenCanvas(BOARD_WIDE, tall);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a board on');
  context.fillStyle = cssRgb(edge);
  context.fillRect(0, 0, BOARD_WIDE, tall);
  context.fillStyle = cssRgb(board);
  context.fillRect(BORDER, BORDER, BOARD_WIDE - 2 * BORDER, tall - 2 * BORDER);
  const script = scriptOf(n);
  const ink: Lettered['ink'] = (
    lines,
    wide,
    cap,
    colour,
    height,
    [from, to] = BETWEEN,
  ) => {
    const fit = Math.min(cap, (to - from) / wide);
    paintStrokes(context, lines, {
      leftPixel: (from + to - wide * fit) / 2,
      baseline: tall * height + fit / 2,
      pixelsPerUnit: fit,
      nibPixels: fit * BOARD_NIB,
      inkColour: cssRgb(colour),
    });
  };
  return {
    canvas,
    fill: (colour, share) => {
      context.fillStyle = cssRgb(colour);
      context.fillRect(BORDER, BORDER, BOARD_WIDE - 2 * BORDER, tall * share);
    },
    block: (colour, left, top, wide, high) => {
      context.fillStyle = cssRgb(colour);
      context.fillRect(left, top, wide, high);
    },
    ink,
    write: (text, cap, colour, height, { lead, hand, span } = {}) => {
      const shift = lead?.advance ?? 0;
      const lines = placedAt(strokes(text, script), 1, shift);
      const drawn = hand === undefined ? lines : scrawled(lines, hand);
      ink(
        [...(lead?.lines ?? []), ...drawn],
        shift + measure(text, script),
        cap,
        colour,
        height,
        span,
      );
    },
  };
}
