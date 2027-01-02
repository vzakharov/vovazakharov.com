import type { Sized } from '@/kernel/shared/typings';

import { fitCanvas } from '@/cube/shared/fit-canvas';

/** `canvas`'s box in CSS pixels, none while it is not drawn. */
export const sizeOf = (canvas: HTMLCanvasElement | null): Sized => ({
  width: canvas?.clientWidth ?? 0,
  height: canvas?.clientHeight ?? 0,
});

/**
 * Sizes `canvas` to its box at the screen's density, and answers the size to
 * draw on it by: the box's in CSS pixels or, where given, `stretched`, which
 * has the box's proportions and is scaled to fill it.
 */
export function fitted(canvas: HTMLCanvasElement, stretched?: Sized): Sized {
  const ratio = globalThis.devicePixelRatio;
  fitCanvas(canvas, ratio);
  const scale =
    stretched === undefined ? ratio : canvas.width / stretched.width;
  canvas.getContext('2d')?.setTransform(scale, 0, 0, scale, 0, 0);
  return stretched ?? sizeOf(canvas);
}
