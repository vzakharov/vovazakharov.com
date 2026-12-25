/** The pixels `canvas` takes at `ratio` of them to each CSS one: the screen's own, where none is given. */
export const pixelsOf = (
  { clientWidth, clientHeight }: HTMLCanvasElement,
  ratio = globalThis.devicePixelRatio,
) => ({
  width: Math.max(1, Math.round(clientWidth * ratio)),
  height: Math.max(1, Math.round(clientHeight * ratio)),
});

/** What draws on `canvas`, a sheet of paper or what is over one. */
export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a sheet on');
  return context;
}

/**
 * Gives `canvas` its `pixelsOf` at `ratio`. Assigning a canvas's size clears
 * it, so only a change is assigned.
 */
export function fitCanvas(canvas: HTMLCanvasElement, ratio?: number): void {
  const { width, height } = pixelsOf(canvas, ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
