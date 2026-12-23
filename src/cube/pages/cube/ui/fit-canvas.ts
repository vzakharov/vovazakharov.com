/**
 * Gives `canvas` `ratio` pixels to each CSS one. Assigning a canvas's size
 * clears it, so only a change is assigned.
 */
export function fitCanvas(canvas: HTMLCanvasElement, ratio: number): void {
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
