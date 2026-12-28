import type { Sized } from '@/kernel/shared/typings';

import { FOV_Y } from '@/cube/shared/lib/body';
import { SHEET_SIZE, type Vec3 } from '@/cube/entities/world';

/** A box on the page, in CSS pixels from its top left corner. */
type Laid = Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>;

/**
 * Where the middle of a sheet of paper held square to the eyes is, ahead,
 * right and up of them in room sides, for it to be seen just where the page
 * has `laid`, over a scene that fills `screen`.
 */
export function heldPlace(
  { left, top, width, height }: Laid,
  screen: Sized,
): Vec3 {
  const side = SHEET_SIZE.wide / width;
  return [
    (screen.height / 2 / Math.tan(FOV_Y / 2)) * side,
    (left + width / 2 - screen.width / 2) * side,
    (screen.height / 2 - (top + height / 2)) * side,
  ];
}
