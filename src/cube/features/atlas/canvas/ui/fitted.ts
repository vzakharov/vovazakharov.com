import type { Sized } from '@/kernel/shared/typings';

/** `canvas`'s box in CSS pixels, none while it is not drawn. */
export const sizeOf = (canvas: HTMLCanvasElement | null): Sized => ({
  width: canvas?.clientWidth ?? 0,
  height: canvas?.clientHeight ?? 0,
});

/** `canvas` sized to its box at the screen's density, and its size in CSS pixels. */
export function fitted(canvas: HTMLCanvasElement): Sized {
  const ratio = globalThis.devicePixelRatio;
  const { width, height } = sizeOf(canvas);
  const across = Math.max(1, Math.round(width * ratio));
  const down = Math.max(1, Math.round(height * ratio));
  // Assigning a canvas's size clears it, so only a change is assigned.
  if (canvas.width !== across) canvas.width = across;
  if (canvas.height !== down) canvas.height = down;
  canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}
