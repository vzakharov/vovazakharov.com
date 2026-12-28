import { type Canvas, canvasOf, inkAt } from '../model/canvas';

/** The edges alone of what is on `canvas`: `partOf` tells one part from another, the higher drawn where two meet. */
export function edgesOf(
  canvas: Canvas,
  partOf: (ink: number) => number,
): Canvas {
  const { wide, tall, dots } = canvas;
  const edges = canvasOf(wide, tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const ink = dots[y * wide + x] ?? 0;
      const part = partOf(ink);
      if (part === 0) continue;
      const isEdge = [
        inkAt(canvas, x - 1, y),
        inkAt(canvas, x + 1, y),
        inkAt(canvas, x, y - 1),
        inkAt(canvas, x, y + 1),
      ].some((beside) => partOf(beside) < part);
      if (isEdge) edges.dots[y * wide + x] = ink;
    }
  }
  return edges;
}
