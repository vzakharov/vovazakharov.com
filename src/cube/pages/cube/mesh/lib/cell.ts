import type { Cell } from '@/cube/entities/world';

/** How many low bits of a room's place a vertex carries on each axis. */
const CELL_BITS = 6n;
const CELL_MASK = (1n << CELL_BITS) - 1n;

/** The low bits of a room's column and of its row: all a shader knows it by. A pattern drawn across rooms repeats every 64 of them, farther than an eye sees. */
export const columnAndRow = ({ x, y }: Cell): readonly [number, number] => [
  Number(x & CELL_MASK),
  Number(y & CELL_MASK),
];

/** `columnAndRow` as a vertex holds them, the row a byte up. */
export function cellOf(room: Cell): number {
  const [column, row] = columnAndRow(room);
  return column | (row << 8);
}
