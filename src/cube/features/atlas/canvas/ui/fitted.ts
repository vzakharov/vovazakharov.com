import type { Sized } from '@/kernel/shared/typings';

import { fitCanvas } from '@/cube/shared/fit-canvas';

/** `canvas`'s box in CSS pixels, none while it is not drawn. */
export const sizeOf = (canvas: HTMLCanvasElement | null): Sized => ({
  width: canvas?.clientWidth ?? 0,
  height: canvas?.clientHeight ?? 0,
});

/**
 * `canvas` sized to its box at the screen's density, and the size it is then
 * drawn on by: its box's in CSS pixels or, where given, `stretched`, which the
 * box is filled with whatever its own size.
 */
export function fitted(canvas: HTMLCanvasElement, stretched?: Sized): Sized {
  const ratio = globalThis.devicePixelRatio;
  fitCanvas(canvas, ratio);
  const scale =
    stretched === undefined ? ratio : canvas.width / stretched.width;
  canvas.getContext('2d')?.setTransform(scale, 0, 0, scale, 0, 0);
  return stretched ?? sizeOf(canvas);
}
