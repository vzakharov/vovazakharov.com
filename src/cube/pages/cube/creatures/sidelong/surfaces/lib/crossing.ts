import type { Placed } from '@/scene/shared/lib/plane';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { type InRoom, minus, type Vec3 } from '@/cube/entities/world';
import { cellMiddle, cellOf, CELLS } from '@/cube/features/decor';

import { CELLS_ABOUT, costOf } from '../../../roam';
import { type Bared, rowsOf } from './bared';
import {
  type Face,
  FACES,
  heightOver,
  isWall,
  type OnFace,
  placeUnder,
  PLANES,
  pointOn,
  WALL_FACES,
} from './faces';

/** A place on a face, as that itself has it. */
export type FacePlace = OnFace & Placed<InRoom>;

/** Every cell of every face there may be, one face after another and row by row. */
const TO_A_FACE = CELLS * CELLS;
const EVERY = FACES.length * TO_A_FACE;

const cellOn = (face: Face, { u, v }: InRoom): number =>
  FACES.indexOf(face) * TO_A_FACE +
  Math.min(cellOf(v), rowsOf(face) - 1) * CELLS +
  cellOf(u);

function placeOf(cell: number): FacePlace {
  const face = FACES[Math.floor(cell / TO_A_FACE)] ?? 'floor';
  const own = cell % TO_A_FACE;
  return {
    face,
    at: {
      u: cellMiddle(own % CELLS),
      v: cellMiddle(Math.floor(own / CELLS)),
    },
  };
}

/** The cells over an edge from one, by the cell: a wall's from the ceiling and from the floor, and theirs from it. */
const OVER_EDGES: ReadonlyMap<number, readonly number[]> = (() => {
  const over = new Map<number, number[]>();
  const join = (a: number, b: number): void => {
    over.set(a, [...(over.get(a) ?? []), b]);
    over.set(b, [...(over.get(b) ?? []), a]);
  };
  for (const wall of WALL_FACES) {
    for (let column = 0; column < CELLS; column += 1) {
      const u = cellMiddle(column);
      for (const [face, v] of [
        ['ceiling', 0],
        ['floor', CEILING_HEIGHT],
      ] as const) {
        const edge = pointOn(PLANES[wall], { u, v });
        join(
          cellOn(wall, { u, v }),
          cellOn(face, placeUnder(PLANES[face], edge)),
        );
      }
    }
  }
  return over;
})();

/** How much it would rather be up: what a step on each face costs beside one on the ceiling. */
const COSTS = { ceiling: 1, wall: 1.15, floor: 1.6 };
const costOn = (face: Face): number =>
  COSTS[face === 'ceiling' || face === 'floor' ? face : 'wall'];

/** How near an edge it does not go along that, in room sides, and how much dearer a step right by it is. */
const BESIDE_EDGE = 0.07;
const DEARER = 0.8;

const LEVELS: readonly Face[] = ['floor', 'ceiling'];

/** The faces that meet one at an edge it can be left over. */
const beside = (face: Face, { walls }: Bared): readonly Face[] =>
  isWall(face) ? LEVELS : walls;

/** How far a place of a face is from the nearest edge of that, those with the `crossed` aside. */
function offEdges(
  bared: Bared,
  { face, at }: FacePlace,
  crossed: ReadonlySet<Face> = new Set(),
): number {
  const point = pointOn(PLANES[face], at);
  return Math.min(
    ...beside(face, bared)
      .filter((next) => !crossed.has(next))
      .map((next) => heightOver(PLANES[next], point)),
  );
}

/** How much room there is about a place of a face: off what stands there, and off every edge of that but those with the `crossed`. Less than nothing where the face is not there. */
export function roomAbout(
  bared: Bared,
  place: FacePlace,
  crossed?: ReadonlySet<Face>,
): number {
  const { face, at } = place;
  if (!bared.has(face, at)) return -1;
  const clear = bared.on(face)?.clearAt(at) ?? 0;
  return Math.min(clear, offEdges(bared, place, crossed));
}

/** What a step on each cell costs one so wide, in cells of open ceiling, each told once it is asked for. */
function pricing(bared: Bared, girth: number): (cell: number) => number {
  const known = new Float64Array(EVERY).fill(-1);
  return (cell) => {
    const told = known[cell] ?? Infinity;
    if (told >= 0) return told;
    const place = placeOf(cell);
    const { face, at } = place;
    const clear = bared.on(face)?.clear[cell % TO_A_FACE];
    const off = Math.min(BESIDE_EDGE, offEdges(bared, place));
    const cost =
      clear === undefined || !bared.has(face, at)
        ? Infinity
        : costOn(face) *
          costOf(clear, girth) *
          (1 + DEARER * (1 - Math.max(0, off) / BESIDE_EDGE));
    known[cell] = cost;
    return cost;
  };
}

/** The cells about one on its own face, and how far each is. */
const aboutIt = (cell: number): Array<readonly [cell: number, far: number]> => {
  const [column, start] = [cell % CELLS, cell - (cell % TO_A_FACE)];
  return CELLS_ABOUT.flatMap(
    ({ over, down, far }): Array<readonly [number, number]> => {
      const other = cell + over + down * CELLS;
      const isThere =
        column + over >= 0 &&
        column + over < CELLS &&
        other >= start &&
        other < start + TO_A_FACE;
      return isThere ? [[other, far]] : [];
    },
  );
};

/**
 * The way from one place to another over whatever faces of the room it is
 * cheapest by for one of such a `girth`, cell by cell: up a wall and over the
 * ceiling, and from one wall to the next never but by one of those, a pillar
 * standing in every corner.
 */
export function crossing(
  bared: Bared,
  from: FacePlace,
  to: FacePlace,
  girth: number,
): FacePlace[] {
  const priceOf = pricing(bared, girth);
  const [start, end] = [cellOn(from.face, from.at), cellOn(to.face, to.at)];
  const goal = pointOn(PLANES[to.face], to.at);
  const left = (cell: number): number => {
    const { face, at } = placeOf(cell);
    const way: Vec3 = minus(goal, pointOn(PLANES[face], at));
    // A little short, so that it is never more than what is left.
    return 0.98 * CELLS * Math.hypot(...way);
  };
  const whole = new Float64Array(EVERY).fill(Infinity);
  const last = new Int32Array(EVERY).fill(-1);
  const isDone = new Uint8Array(EVERY);
  /** The cells to go on from, by what a way through each comes to in all. */
  const waiting: number[][] = [];
  const reach = (cell: number, cost: number, by: number): void => {
    if (cost >= (whole[cell] ?? 0)) return;
    whole[cell] = cost;
    last[cell] = by;
    const turn = Math.floor(cost + left(cell));
    (waiting[turn] ??= []).push(cell);
  };
  reach(start, 0, -1);
  for (let turn = 0; turn < waiting.length && isDone[end] === 0; turn += 1) {
    for (const cell of waiting[turn] ?? []) {
      if (isDone[cell] === 1) continue;
      isDone[cell] = 1;
      const [so, own] = [whole[cell] ?? 0, priceOf(cell)];
      const next = [
        ...aboutIt(cell),
        ...(OVER_EDGES.get(cell) ?? []).map((other) => [other, 1] as const),
      ];
      for (const [other, far] of next) {
        if (isDone[other] === 1) continue;
        const cost = so + (far * (own + priceOf(other))) / 2;
        if (cost < Infinity) reach(other, cost, cell);
      }
    }
  }
  const cells: number[] = [];
  for (let cell = last[end] ?? -1; cell !== -1; cell = last[cell] ?? -1) {
    cells.push(cell);
  }
  const between = cells
    .toReversed()
    .slice(1)
    .map((cell) => placeOf(cell));
  return [from, ...between, to];
}
