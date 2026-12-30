import type { Palette } from '../../canvas';
import type { Dimming } from '../model/fades';
import { type Box, type LitShape, outlineOf } from '../model/lit-shape';
import { TROD, type Trod } from '../model/shown';

/** The colour a room takes, by whether it was stood in. */
export const ROOM_COLOURS = {
  seen: ({ seen }) => seen,
  walked: ({ floor }) => floor,
} satisfies Record<Trod, (palette: Palette) => string>;

/** `box` with its edges on whole pixels of the screen, so that two cut side by side leave no gap. */
export function crisp<Of extends Box>(
  context: CanvasRenderingContext2D,
  box: Of,
): Of {
  const { left, top, width, height } = box;
  const { a: scale } = context.getTransform();
  const whole = (at: number) => Math.round(at * scale) / scale;
  const [x, y] = [whole(left), whole(top)];
  return {
    ...box,
    left: x,
    top: y,
    width: whole(left + width) - x,
    height: whole(top + height) - y,
  };
}

/** What is `lit` of the rooms known so well, where that light is `dimmed`, and the `seams` between rooms, lines that go out with it. */
export type Lighting = {
  lit: (trod: Trod) => Iterable<LitShape>;
  dimmed: Iterable<Dimming>;
  seams: Iterable<Box>;
};

/** Adds to the path of `context` what of a box is on the light's side of its lines. */
function trace(context: CanvasRenderingContext2D, shape: LitShape): void {
  const { left, top, width, height, within } = shape;
  if (within.length === 0) {
    context.rect(left, top, width, height);
    return;
  }
  const [first, ...rest] = outlineOf(shape);
  if (first === undefined) return;
  context.moveTo(first.x, first.y);
  for (const { x, y } of rest) context.lineTo(x, y);
  context.closePath();
}

function fill(
  context: CanvasRenderingContext2D,
  shapes: Iterable<LitShape>,
  colour: string,
): void {
  // One shape, or the edges of a room and of the way out of it would show.
  context.beginPath();
  for (const shape of shapes) trace(context, shape);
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
    [...seams].map((box) => ({ ...crisp(context, box), within: [] })),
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
