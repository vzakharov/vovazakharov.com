import type { Shape } from '../model/design';

type Cell = Shape[number];

const BESIDE = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** `shape` pushed into the corner, its cells row by row. */
function settledShape(shape: Shape): Shape {
  const left = Math.min(...shape.map(([x]) => x));
  const top = Math.min(...shape.map(([, y]) => y));
  return shape
    .map(([x, y]): Cell => [x - left, y - top])
    .toSorted(([ax, ay], [bx, by]) => ay - by || ax - bx);
}

/**
 * `shape` in each of its four turns, clockwise, all in the one square box
 * that it turns in the middle of.
 */
export function formsOf(shape: Shape): readonly Shape[] {
  const lying = settledShape(shape);
  const wide = Math.max(...lying.map(([x]) => x)) + 1;
  const tall = Math.max(...lying.map(([, y]) => y)) + 1;
  const side = Math.max(wide, tall);
  const [dx, dy] = [
    Math.floor((side - wide) / 2),
    Math.floor((side - tall) / 2),
  ];
  let form: Shape = lying.map(([x, y]): Cell => [x + dx, y + dy]);
  return Array.from({ length: 4 }, () => {
    const now = form;
    form = now.map(([x, y]): Cell => [side - 1 - y, x]);
    return now;
  });
}

const keyOf = (shape: Shape): string =>
  settledShape(shape)
    .map((cell) => cell.join(','))
    .join('/');

/** Every shape of `count` cells side by side, each once, whichever way it is turned. */
export function everyShape(count: number): readonly Shape[] {
  let shapes: readonly Shape[] = [[[0, 0]]];
  for (let cells = 1; cells < count; cells += 1) {
    const grown = new Map<string, Shape>();
    for (const shape of shapes) {
      for (const [x, y] of shape) {
        for (const [dx, dy] of BESIDE) {
          const isTaken = shape.some(
            ([ax, ay]) => ax === x + dx && ay === y + dy,
          );
          if (isTaken) continue;
          const next = settledShape([...shape, [x + dx, y + dy]]);
          const [name = ''] = formsOf(next)
            .map((form) => keyOf(form))
            .toSorted();
          if (!grown.has(name)) grown.set(name, next);
        }
      }
    }
    shapes = [...grown.values()];
  }
  return shapes;
}
