import type { CanDispose } from '@/kernel/shared/typings';

/**
 * Calls `draw` once `canvas` is laid out, and again whenever it takes another
 * number of the screen's pixels. A zoom of the page, or a move to a denser
 * screen, can change that and leave the canvas's box as it was, which a
 * `ResizeObserver` alone never tells of.
 */
export function onRefit(
  canvas: HTMLCanvasElement,
  draw: () => void,
): CanDispose {
  const watching = new AbortController();
  const { signal } = watching;
  const sizes = new ResizeObserver(draw);
  sizes.observe(canvas);
  /** Waits for the density to be any but what it is now, and then for the next. */
  const watchDensity = (): void => {
    matchMedia(
      `(resolution: ${String(globalThis.devicePixelRatio)}dppx)`,
    ).addEventListener(
      'change',
      () => {
        watchDensity();
        draw();
      },
      { once: true, signal },
    );
  };
  watchDensity();
  return {
    dispose: () => {
      sizes.disconnect();
      watching.abort();
    },
  };
}
