import { type Playing } from '../../staging';
import type { Spot } from '../../canvas';
import { type Kit } from '../../kit';

/** A side of what lies in cells: it runs along the net of the board, and is as long as it is straight. */
export type Side = { from: Spot; to: Spot; kind: number };

/** The sides of all that fills its cells, each once, a side between two kinds being the first's. */
export function contoursOf(kit: Kit, { game, world }: Playing): Side[] {
  const { wide, tall } = game;
  const { across, along } = kit.goes;
  const at = (column: number, row: number): number => {
    const x = across ? (column + wide) % wide : column;
    const y = along ? (row + tall) % tall : row;
    if (x < 0 || y < 0 || x >= wide || y >= tall) return 0;
    const kind = world.tiles[y * wide + x] ?? 0;
    return kit.cast[kind]?.texture === null ? 0 : kind;
  };
  const sides: Side[] = [];
  /** Walks one line of the net, `pair` being what lies on its two sides at each step. */
  const walk = (
    many: number,
    pair: (n: number) => readonly [number, number],
    place: (n: number) => Spot,
  ): void => {
    let begun = 0;
    let last = 0;
    for (let n = 0; n <= many; n += 1) {
      const [one, other] = n < many ? pair(n) : [0, 0];
      const kind = one === other ? 0 : one || other;
      if (kind === last) continue;
      if (last !== 0) {
        sides.push({ from: place(begun), to: place(n), kind: last });
      }
      [begun, last] = [n, kind];
    }
  };
  for (let y = 0; y <= tall; y += 1) {
    walk(
      wide,
      (x) => [at(x, y - 1), at(x, y)],
      (x) => ({ x, y }),
    );
  }
  for (let x = 0; x <= wide; x += 1) {
    walk(
      tall,
      (y) => [at(x - 1, y), at(x, y)],
      (y) => ({ x, y }),
    );
  }
  return sides;
}
