import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import { cssRgb, hsl } from '@/cube/shared/lib/colour';
import { SHEET_TACK } from '@/cube/entities/world';
import { drawInk, drawSheet, type WithDrawing } from '@/cube/features/paper';

/**
 * The texture's width in pixels: about what the sheet takes up of a large
 * screen at arm's length.
 */
const WIDTH = 420;
const HEIGHT = (WIDTH * JOTTED_ON.tall) / JOTTED_ON.wide;
/** The last level the sheet is drawn anew at: its size as seen from across the restroom. */
export const DRAWN_TO = 4;

/** The drawing pin's brass, and the shade under it. */
const BRASS = {
  light: cssRgb(hsl(44, 0.75, 0.78)),
  dark: cssRgb(hsl(36, 0.65, 0.36)),
  under: 'rgb(0 0 0 / 28%)',
};

/** The key of the restroom a sheet is pinned in, whose paper it is. */
export type WithSheetOf = { sheetOf: string };

/** What is on a pinned sheet: whose paper it is, and what is drawn there. */
export type SheetPinned = WithDrawing & WithSheetOf;

/** A pinned sheet's picture for each level of its texture, the whole first. */
export type SheetLevels = readonly ImageBitmap[];

function painted({ sheetOf, drawing }: SheetPinned, level: number) {
  const width = WIDTH >> level;
  const canvas = new OffscreenCanvas(width, HEIGHT >> level);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to pin a drawing on');
  drawSheet(context, canvas, sheetOf);
  drawInk(context, drawing, canvas);
  const [x, y] = [width / 2, width * SHEET_TACK.down];
  const radius = width * SHEET_TACK.radius;
  const dab = (dx: number, dy: number, size: number, fill: string): void => {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x + dx * radius, y + dy * radius, size * radius, 0, 7);
    context.fill();
  };
  dab(0.25, 0.45, 1.1, BRASS.under);
  dab(0, 0, 1, BRASS.dark);
  dab(-0.12, -0.14, 0.78, BRASS.light);
  return canvas.transferToImageBitmap();
}

/**
 * Paints `sheet` with a pin through it: a long drawing takes a second of a
 * phone's thread, so the page has `paintAhead` do it elsewhere.
 */
export const paintSheet = (sheet: SheetPinned): SheetLevels =>
  Array.from({ length: DRAWN_TO + 1 }, (_, level) => painted(sheet, level));
