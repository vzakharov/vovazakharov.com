import { QUALITY_KEY } from '../../../scene';

/** Listens for the sign the sleeper on the island wakes at: any key, or a press on `canvas`. */
export function sleeper(canvas: HTMLCanvasElement) {
  let woken = false;
  // The quality's key changes how the scene is drawn, and leaves it asleep.
  const wake = (event: Event): void => {
    if (event instanceof KeyboardEvent && event.code === QUALITY_KEY) return;
    woken = true;
  };
  globalThis.addEventListener('keydown', wake);
  canvas.addEventListener('pointerdown', wake, { once: true });
  return {
    woken: (): boolean => woken,
    dispose: (): void => {
      globalThis.removeEventListener('keydown', wake);
      canvas.removeEventListener('pointerdown', wake);
    },
  };
}
