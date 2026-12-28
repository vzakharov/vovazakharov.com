import type { Palette } from '../../canvas';
import type { Dimming } from '../model/fades';
import type { Box } from '../model/lit';
import { TROD, type Trod } from '../model/shown';

/** The colour a room takes, by whether it was stood in. */
export const ROOM_COLOURS = {
  seen: ({ seen }) => seen,
  walked: ({ floor }) => floor,
} satisfies Record<Trod, (palette: Palette) => string>;

/** `box` with its edges on whole pixels of the screen, so that two cut side by side leave no gap. */
export function crisp(
  context: CanvasRenderingContext2D,
  { left, top, width, height }: Box,
): Box {
  const { a: scale } = context.getTransform();
  const whole = (at: number) => Math.round(at * scale) / scale;
  const [x, y] = [whole(left), whole(top)];
  return {
    left: x,
    top: y,
    width: whole(left + width) - x,
    height: whole(top + height) - y,
  };
}

/** What is `lit` of the rooms known so well, where that light is `dimmed`, and the `seams` between rooms, lines that go out with it. */
export type Lighting = {
  lit: (trod: Trod) => Iterable<Box>;
  dimmed: Iterable<Dimming>;
  seams: Iterable<Box>;
};

function fill(
  context: CanvasRenderingContext2D,
  boxes: Iterable<Box>,
  colour: string,
): void {
  // One shape, or the edges of a room and of the way out of it would show.
  context.beginPath();
  for (const { left, top, width, height } of boxes)
    context.rect(left, top, width, height);
  context.fillStyle = colour;
  context.fill();
}

/** Lights rooms on a canvas with nothing drawn yet: where their light goes out is cut out of it. */
export function light(
  context: CanvasRenderingContext2D,
  { lit, dimmed, seams }: Lighting,
  palette: Palette,
): void {
  for (const trod of TROD)
    fill(context, lit(trod), ROOM_COLOURS[trod](palette));
  fill(
    context,
    [...seams].map((box) => crisp(context, box)),
    palette.seam,
  );
  context.globalCompositeOperation = 'destination-out';
  for (const { whole, gone, isRound, ...box } of dimmed) {
    const radius = Math.hypot(gone.x - whole.x, gone.y - whole.y);
    const dark = isRound
      ? context.createRadialGradient(gone.x, gone.y, radius, gone.x, gone.y, 0)
      : context.createLinearGradient(whole.x, whole.y, gone.x, gone.y);
    dark.addColorStop(0, 'transparent');
    dark.addColorStop(1, 'black');
    context.fillStyle = dark;
    const { left, top, width, height } = crisp(context, box);
    context.fillRect(left, top, width, height);
  }
  context.globalCompositeOperation = 'source-over';
}
