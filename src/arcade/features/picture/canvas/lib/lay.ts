import type { Point as Spot } from '@/scene/shared/lib/plane';

import type { Box, Canvas } from '../model/canvas';

/** What row of inks a picture is laid in. */
export type WithInkRow = { inkRow: number };

/** That, and whether it is turned about. */
export type Laid = WithInkRow & { flip: boolean };

/** An ink of a picture as it is where that is laid in a row: one of a row's own eight becomes this row's, any other stays what it is. */
export const inkInRow = (ink: number, row: number): number =>
  ink < 8 ? ink + row * 8 : ink;

/** Lays `picture` over `canvas`, stretched to fill `box`. */
export function layStretched(
  canvas: Canvas,
  picture: Canvas,
  box: Box,
  { inkRow = 0, flip = false } = {},
): void {
  const [left, top] = [Math.round(box.x), Math.round(box.y)];
  const wide = Math.round(box.x + box.wide) - left;
  const tall = Math.round(box.y + box.tall) - top;
  if (wide <= 0 || tall <= 0) return;
  const from = Math.max(0, -left);
  const to = Math.min(wide, canvas.wide - left);
  const last = Math.min(tall, canvas.tall - top);
  const isWhole = wide === picture.wide;
  for (let y = Math.max(0, -top); y < last; y += 1) {
    const taken = Math.floor(((y + 0.5) * picture.tall) / tall) * picture.wide;
    const into = (top + y) * canvas.wide + left;
    for (let x = from; x < to; x += 1) {
      const across = isWhole
        ? x
        : Math.floor(((x + 0.5) * picture.wide) / wide);
      const ink =
        picture.dots[taken + (flip ? picture.wide - 1 - across : across)] ?? 0;
      if (ink !== 0) canvas.dots[into + x] = inkInRow(ink, inkRow);
    }
  }
}

/** Lays `picture` over `canvas` as large as it is, its corner at `at`. */
export function lay(
  canvas: Canvas,
  picture: Canvas,
  { x, y }: Spot,
  laid?: Partial<Laid>,
): void {
  const { wide, tall } = picture;
  layStretched(
    canvas,
    picture,
    { x: Math.round(x), y: Math.round(y), wide, tall },
    laid,
  );
}
