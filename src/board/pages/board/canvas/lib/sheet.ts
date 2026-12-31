import type { Sized } from '@/kernel/shared/typings';

import type { Zooming } from '@/scene/shared/lib/plane';

/** The ground left around the board on its sheet, in CSS pixels. */
export const SHEET_MARGIN = 96;

/** PDF readers refuse a page over 14,400 points a side, a CSS pixel being ¾ of a point. */
export const MAX_SHEET_SIDE = 19_200;

/** A page and how large the board is drawn on it: at its own size, or smaller where the limit asks for it. */
export type Sheet = Sized & Zooming;

/** The one page that holds a board of this size. */
export function sheetFor({ width, height }: Sized): Sheet {
  const zoom = Math.min(
    1,
    (MAX_SHEET_SIDE - 2 * SHEET_MARGIN) / Math.max(width, height, 1),
  );
  const side = (length: number): number =>
    Math.min(MAX_SHEET_SIDE, Math.ceil(length * zoom) + 2 * SHEET_MARGIN);
  return { width: side(width), height: side(height), zoom };
}
