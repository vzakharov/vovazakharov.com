import type { WithTall } from '@/kernel/shared/typings';

import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  type InRoom,
  type InSetting,
  type Vec3,
  WALL_HALF,
  type WithQuads,
} from '@/cube/entities/world';

/** How many cells a floor is told by along each side. */
export const CELLS = 64;

/** Past this many cells off, one distance is as good as another. */
const TOLD_WITHIN = 10;

/** What lies no higher than this is stepped on, in room sides. */
const STEPPED_ON = 0.012;

/** How much of a room side half a room's pillar takes, at the most. */
const PILLAR = 0.045;

/** What stands in a room, in its own frame, by which one who is `tall` room sides gets about it. */
export type Furnished = InSetting & WithQuads & WithTall;

/**
 * How far each place on a room's floor is from the nearest thing in the way of
 * one so tall, in room sides: 0 in the midst of one, and no more than the ten
 * cells it is told within.
 */
export type Floor = {
  /** By cell, row by row from the north-west corner. */
  clear: Float32Array;
  clearAt: (at: InRoom) => number;
};

/** The cell a place is in, along one side. */
export const cellOf = (along: number): number =>
  clamp(Math.floor(along * CELLS), 0, CELLS - 1);

/** The middle of a cell, along one side. */
export const cellMiddle = (cell: number): number => (cell + 0.5) / CELLS;

/** Whether `u`, `v` is within the outline `corners` have on the floor, whichever way round they go. */
function isUnder(corners: readonly Vec3[], u: number, v: number): boolean {
  let side = 0;
  for (const [nth, [au, , av]] of corners.entries()) {
    const next = corners[(nth + 1) % corners.length];
    if (next === undefined) return false;
    const turn = (next[0] - au) * (v - av) - (next[2] - av) * (u - au);
    if (turn === 0) continue;
    if (side !== 0 && turn > 0 !== side > 0) return false;
    side = turn;
  }
  return side !== 0;
}

/** Marks in `taken` every cell the outline of `corners` goes through or holds the middle of. */
function mark(taken: Uint8Array, corners: readonly Vec3[]): void {
  const us = corners.map(([u]) => u);
  const vs = corners.map((corner) => corner[2]);
  for (const [nth, corner] of corners.entries()) {
    const next = corners[(nth + 1) % corners.length];
    if (next === undefined) continue;
    const { 0: u, 2: v } = corner;
    const [east, south] = [next[0] - u, next[2] - v];
    const steps = Math.ceil(
      2 * CELLS * Math.max(Math.abs(east), Math.abs(south)),
    );
    for (let step = 0; step <= steps; step += 1) {
      const share = steps === 0 ? 0 : step / steps;
      taken[cellOf(v + share * south) * CELLS + cellOf(u + share * east)] = 1;
    }
  }
  const [west, east] = [cellOf(Math.min(...us)), cellOf(Math.max(...us))];
  const [north, south] = [cellOf(Math.min(...vs)), cellOf(Math.max(...vs))];
  for (let row = north; row <= south; row += 1) {
    for (let column = west; column <= east; column += 1) {
      if (isUnder(corners, cellMiddle(column), cellMiddle(row))) {
        taken[row * CELLS + column] = 1;
      }
    }
  }
}

/** How many cells each cell is from the nearest one `taken` in its own row, `TOLD_WITHIN` at the most. */
function alongRows(taken: Uint8Array): Uint8Array {
  const off = new Uint8Array(CELLS * CELLS).fill(TOLD_WITHIN);
  for (let row = 0; row < CELLS; row += 1) {
    const from = row * CELLS;
    let since = TOLD_WITHIN;
    for (let cell = from; cell < from + CELLS; cell += 1) {
      since = taken[cell] === 1 ? 0 : Math.min(since + 1, TOLD_WITHIN);
      off[cell] = since;
    }
    since = TOLD_WITHIN;
    for (let cell = from + CELLS - 1; cell >= from; cell -= 1) {
      since = taken[cell] === 1 ? 0 : Math.min(since + 1, TOLD_WITHIN);
      off[cell] = Math.min(off[cell] ?? since, since);
    }
  }
  return off;
}

/** The floor of a room as one who walks it finds it, with everything that is `standing` there in the way. */
export function floorOf({ setting, quads, tall }: Furnished): Floor {
  const taken = new Uint8Array(CELLS * CELLS);
  for (const { corners } of quads) {
    const ups = corners.map(([, up]) => up);
    if (Math.max(...ups) <= STEPPED_ON || Math.min(...ups) >= tall) continue;
    mark(taken, corners);
  }
  const rows = alongRows(taken);
  const [east, south, west, north] = setting.closed;
  const clear = new Float32Array(CELLS * CELLS);
  for (let row = 0; row < CELLS; row += 1) {
    for (let column = 0; column < CELLS; column += 1) {
      let least = TOLD_WITHIN ** 2;
      for (
        let other = Math.max(0, row - TOLD_WITHIN);
        other <= Math.min(CELLS - 1, row + TOLD_WITHIN);
        other += 1
      ) {
        const across = rows[other * CELLS + column] ?? TOLD_WITHIN;
        least = Math.min(least, across ** 2 + (other - row) ** 2);
      }
      const [u, v] = [cellMiddle(column), cellMiddle(row)];
      const corner = Math.hypot(Math.min(u, 1 - u), Math.min(v, 1 - v));
      const away = Math.min(
        (Math.sqrt(least) - 0.5) / CELLS,
        corner - PILLAR,
        ...(east ? [1 - WALL_HALF - u] : []),
        ...(south ? [1 - WALL_HALF - v] : []),
        ...(west ? [u - WALL_HALF] : []),
        ...(north ? [v - WALL_HALF] : []),
      );
      clear[row * CELLS + column] = Math.max(0, away);
    }
  }
  const at = (column: number, row: number): number =>
    clear[clamp(row, 0, CELLS - 1) * CELLS + clamp(column, 0, CELLS - 1)] ?? 0;
  return {
    clear,
    clearAt: ({ u, v }) => {
      const [x, y] = [u * CELLS - 0.5, v * CELLS - 0.5];
      const [column, row] = [Math.floor(x), Math.floor(y)];
      const over = x - column;
      return lerp(
        lerp(at(column, row), at(column + 1, row), over),
        lerp(at(column, row + 1), at(column + 1, row + 1), over),
        y - row,
      );
    },
  };
}
