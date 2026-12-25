import type { Sized } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { JOTTED_ON, type Sheet } from '@/cube/shared/backend-protocol';
import { cssRgb, type Rgb } from '@/cube/shared/lib/colour';
import { type LooseSheet, roomKey } from '@/cube/entities/world';

/** What drawing a sheet asks of a 2D canvas context, on or off screen. */
export type Papering = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'scale'
  | 'translate'
  | 'rotate'
  | 'fillStyle'
  | 'fillRect'
  | 'createRadialGradient'
>;

/** What a sheet goes by: it is creased its own way, and no other is. */
export const sheetName = ({ room, beat }: Sheet): string =>
  `${room}/${String(beat)}`;

/** The same of a sheet as the world has it, loose. */
export const looseName = ({ room, beat }: LooseSheet): string =>
  sheetName({ room: roomKey(room), beat });

/** The colour of a sheet where it lies flat. */
export const SHEET_TONE: Rgb = [0.957, 0.945, 0.91];

const CREASES = 9;
const FLECKS = 260;

const Paper = roll.struct({
  creases: roll.over(
    roll.key({ i: roll.int }),
    roll.struct({
      x: roll.uniform(0.05, 0.95),
      y: roll.uniform(0.05, 0.95),
      angle: roll.uniform(0, 2 * Math.PI),
      depth: roll.uniform(0.35, 1),
      long: roll.uniform(140, 620),
      reach: roll.uniform(40, 170),
    }),
  ),
  flecks: roll.over(
    roll.key({ i: roll.int }),
    roll.struct({
      x: roll.uniform(0, 1),
      y: roll.uniform(0, 1),
      angle: roll.uniform(0, Math.PI),
      long: roll.uniform(1.5, 7),
      dark: roll.uniform(0.02, 0.08),
    }),
  ),
});

const word = pathHash('0');

const shade = (alpha: number): string => `rgb(70 60 40 / ${alpha})`;
const shine = (alpha: number): string => `rgb(255 255 255 / ${alpha})`;

/** `tint` as thick as `alpha` at the origin, gone at 1 from it. */
function fading(
  context: Papering,
  tint: (alpha: number) => string,
  alpha: number,
): CanvasGradient {
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, tint(alpha));
  gradient.addColorStop(0.35, tint(alpha * 0.45));
  gradient.addColorStop(1, tint(0));
  return gradient;
}

/**
 * Draws a blank sheet over a canvas `width` by `height` pixels: off-white, and
 * creased as the sheet `sheet` names is and no other.
 */
export function drawSheet(
  context: Papering,
  { width, height }: Sized,
  sheet: string,
): void {
  const { creases, flecks } = rollWith(Paper, (path) =>
    word(`cube/sheet/${sheet}/${path}`),
  );
  const { wide, tall } = JOTTED_ON;
  context.save();
  context.scale(width / wide, height / tall);
  context.fillStyle = cssRgb(SHEET_TONE);
  context.fillRect(0, 0, wide, tall);
  for (let i = 0; i < CREASES; i += 1) {
    const { x, y, angle, depth, long, reach } = creases.at({ i });
    context.save();
    context.translate(x * wide, y * tall);
    context.rotate(angle);
    // One side of it falls away from the light, the other turns to it.
    context.scale(long, reach);
    context.fillStyle = fading(context, shade, 0.055 * depth);
    context.fillRect(-1, 0, 2, 1);
    context.scale(1, -0.6);
    context.fillStyle = fading(context, shine, 0.4 * depth);
    context.fillRect(-1, 0, 2, 1);
    context.restore();
  }
  for (let i = 0; i < FLECKS; i += 1) {
    const { x, y, angle, long, dark } = flecks.at({ i });
    context.save();
    context.translate(x * wide, y * tall);
    context.rotate(angle);
    context.fillStyle = shade(dark);
    context.fillRect(0, 0, long, 0.9);
    context.restore();
  }
  context.restore();
}
