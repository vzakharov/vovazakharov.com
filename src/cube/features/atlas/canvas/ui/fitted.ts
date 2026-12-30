import type { Sized } from '@/kernel/shared/typings';

import { fitCanvas } from '@/cube/shared/lib/fit-canvas';

/** `canvas`'s box in CSS pixels, none while it is not drawn. */
export const sizeOf = (canvas: HTMLCanvasElement | null): Sized => ({
  width: canvas?.clientWidth ?? 0,
  height: canvas?.clientHeight ?? 0,
});

/** `canvas` sized to its box at the screen's density, and its size in CSS pixels. */
export function fitted(canvas: HTMLCanvasElement): Sized {
  const ratio = globalThis.devicePixelRatio;
  fitCanvas(canvas, ratio);
  canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return sizeOf(canvas);
}
