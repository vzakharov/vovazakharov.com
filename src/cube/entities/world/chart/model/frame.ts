import type { Bound, Crossroads } from '../../line';

/** From one crossroads to another, which is no farther west or north. */
export type Between = Bound & { from: Crossroads };

/** The least a map shows, in squares between crossroads, however short its line. */
const LEAST = { wide: 7, tall: 5 } as const;

/** What `size` squares take about the middle of `from` and `to`. */
function widened(from: number, to: number, size: number): [number, number] {
  const start = Math.floor((from + to - size) / 2);
  return [start, start + size];
}

/**
 * What the map of a line that goes by `along` shows: all of it, no nearer an
 * edge than a square. No map is taller than wide, or more than twice as wide as
 * tall, so that on a sheet somewhat wider than tall its squares stay near
 * square.
 */
export function frameOf(along: readonly Crossroads[]): Between {
  const [xs, ys] = [along.map(([x]) => x), along.map(([, y]) => y)];
  const [west, east] = [Math.min(...xs) - 1, Math.max(...xs) + 1];
  const [north, south] = [Math.min(...ys) - 1, Math.max(...ys) + 1];
  const tall = Math.max(LEAST.tall, south - north);
  const wide = Math.max(LEAST.wide, tall, east - west);
  const [left, right] = widened(west, east, wide);
  const [top, bottom] = widened(
    north,
    south,
    Math.max(tall, Math.ceil(wide / 2)),
  );
  return { from: [left, top], to: [right, bottom] };
}

/** Every crossroads in a frame that is on the floor, which has `across` of them a side. */
export function crossroadsOf(
  { from: [west, north], to: [east, south] }: Between,
  across: number,
): Crossroads[] {
  const onFloor = (from: number, to: number): number[] =>
    Array.from({ length: to - from + 1 }, (_, by) => from + by).filter(
      (at) => at >= 0 && at < across,
    );
  const columns = onFloor(west, east);
  return onFloor(north, south).flatMap((y) =>
    columns.map((x): Crossroads => [x, y]),
  );
}
