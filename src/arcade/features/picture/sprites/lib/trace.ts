import { type Canvas, canvasOf, line, type Span } from '../../canvas';
import { SLOT, type Slot } from '../../colour';
import type { Point } from '../model/parts';

/** A line round something, closed, in the square from -1 to 1. */
export type Stroke = { points: readonly Point[]; ink: Slot };

/** The loops along the dots' edges with a dot of `isIn` on their right. */
function loopsOf(
  { wide, tall }: Canvas,
  isIn: (x: number, y: number) => boolean,
): Point[][] {
  const next = new Map<number, number[]>();
  const corner = (x: number, y: number): number => y * (wide + 1) + x;
  const edge = (from: number, to: number): void => {
    next.set(from, [...(next.get(from) ?? []), to]);
  };
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      if (!isIn(x, y)) continue;
      if (!isIn(x, y - 1)) edge(corner(x, y), corner(x + 1, y));
      if (!isIn(x + 1, y)) edge(corner(x + 1, y), corner(x + 1, y + 1));
      if (!isIn(x, y + 1)) edge(corner(x + 1, y + 1), corner(x, y + 1));
      if (!isIn(x - 1, y)) edge(corner(x, y + 1), corner(x, y));
    }
  }
  const loops: Point[][] = [];
  for (const start of next.keys()) {
    const loop: Point[] = [];
    let at: number | undefined = start;
    while (at !== undefined) {
      const to: number | undefined = next.get(at)?.pop();
      if (to === undefined) break;
      loop.push([at % (wide + 1), Math.floor(at / (wide + 1))]);
      at = to;
    }
    if (loop.length > 0) loops.push(loop);
  }
  return loops;
}

/** How far `point` is from the line through `from` and `to`. */
function astray([x, y]: Point, [fx, fy]: Point, [tx, ty]: Point): number {
  const [dx, dy] = [tx - fx, ty - fy];
  const long = Math.hypot(dx, dy);
  if (long === 0) return Math.hypot(x - fx, y - fy);
  return Math.abs(dx * (y - fy) - dy * (x - fx)) / long;
}

/** The corners of a way that matter, none left out being farther than `slack` from it. */
function straightened(way: readonly Point[], slack: number): Point[] {
  const [first, last] = [way[0], way.at(-1)];
  if (first === undefined || last === undefined || way.length < 3) {
    return [...way];
  }
  let [far, most] = [0, slack];
  for (const [n, point] of way.entries()) {
    const off = astray(point, first, last);
    if (off > most) [far, most] = [n, off];
  }
  if (far === 0) return [first, last];
  return [
    ...straightened(way.slice(0, far + 1), slack).slice(0, -1),
    ...straightened(way.slice(far), slack),
  ];
}

/** The outlines of `picture`, and of what is marked on it, as straight lines, the fewer the greater `slack`. */
export function traced(picture: Canvas, slack: number): Stroke[] {
  const { wide, tall, dots } = picture;
  const { main, second, deep, dark, white } = SLOT;
  const inkAt = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= wide || y >= tall ? 0 : (dots[y * wide + x] ?? 0);
  const layers: ReadonlyArray<readonly [Slot, (ink: number) => boolean]> = [
    [main, (ink) => ink !== 0],
    [second, (ink) => ink === second || ink === deep],
    [white, (ink) => ink === white],
    [dark, (ink) => ink === dark],
  ];
  return layers.flatMap(([ink, holds]) =>
    loopsOf(picture, (x, y) => holds(inkAt(x, y))).flatMap((loop) => {
      // Cut in two, since a loop whose ends are one point has no line between them.
      const half = Math.floor(loop.length / 2);
      const [a, b] = [loop.slice(0, half + 1), loop.slice(half)];
      const first = loop[0];
      if (first === undefined) return [];
      const points = [
        ...straightened(a, slack).slice(0, -1),
        ...straightened([...b, first], slack),
      ];
      return points.length < 4 && ink !== dark
        ? []
        : [
            {
              ink,
              points: points.map(
                ([x, y]): Point => [(x / wide) * 2 - 1, (y / tall) * 2 - 1],
              ),
            },
          ];
    }),
  );
}

/** `strokes` drawn a dot thick, `span` large and turned by `turn` radians. */
export function wired(
  strokes: readonly Stroke[],
  { wide, tall }: Span,
  turn: number,
): Canvas {
  const canvas = canvasOf(wide, tall);
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  const place = ([x, y]: Point): { x: number; y: number } => ({
    x: ((x * cosine - y * sine + 1) / 2) * (wide - 1),
    y: ((x * sine + y * cosine + 1) / 2) * (tall - 1),
  });
  // The outline last, for it is what a thing is known by.
  for (const { points, ink } of strokes.toReversed()) {
    for (const [n, to] of points.entries()) {
      const from = points[n - 1];
      if (from === undefined) continue;
      line(
        canvas,
        place(from),
        place(to),
        ink === SLOT.dark ? SLOT.light : ink,
      );
    }
  }
  return canvas;
}
