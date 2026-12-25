import { headingOf } from '@/arcade/shared/headings';

import { FOUR_WAYS } from '../../../design';
import { cellBeside, columnOf, OFF, rowOf } from './board';
import { pick } from './bodies';
import type { Game } from './game';
import { AT, tileAt, whole, type World } from './world';

/** The stretches a road is laid in: three cells of road each way, and a cell between it and the next. */
const STRETCH = 4;

/** The cells of a road from side to side, by how far each is from the middle. */
const ABREAST = [-1, 0, 1];

/** A stretch by its column and row among the stretches. */
type Stretch = readonly [number, number];

const spanOf = ({ wide, tall }: Game): Stretch => [
  Math.floor(wide / STRETCH),
  Math.floor(tall / STRETCH),
];

/** The cell so far from the middle of a stretch. */
const cellIn = (
  { wide }: Game,
  [column, row]: Stretch,
  dx = 0,
  dy = 0,
): number =>
  (row * STRETCH + STRETCH / 2 + dy) * wide +
  column * STRETCH +
  STRETCH / 2 +
  dx;

/** Some of the board's knots, and the ways between them, each said from both its ends. */
type Tree = { knots: readonly Stretch[]; ways: ReadonlySet<string> };

/** A tree over the knots of the board, each two stretches by two. */
function treeOf(game: Game, world: World): Tree {
  const [columns = 1, rows = 1] = spanOf(game).map((many) =>
    Math.floor(many / 2),
  );
  const isIn = ([x, y]: Stretch): boolean =>
    x >= 0 && y >= 0 && x < columns && y < rows;
  const knots: Stretch[] = [[pick(world, columns), pick(world, rows)]];
  const taken = new Set(knots.map((knot) => knot.join(',')));
  const ways = new Set<string>();
  const most = columns * rows;
  // Never so small a road that there is no way to go but round one corner.
  const wanted = Math.max(
    Math.min(4, most),
    Math.ceil(most * (0.6 + 0.1 * pick(world, 4))),
  );
  while (knots.length < wanted) {
    const buds = knots.flatMap(([x, y]) =>
      FOUR_WAYS.map(([dx, dy]) => ({
        way: [x, y, dx, dy].join(','),
        back: [x + dx, y + dy, -dx, -dy].join(','),
        to: [x + dx, y + dy] as const,
      })).filter(({ to }) => isIn(to) && !taken.has(to.join(','))),
    );
    const bud = buds[pick(world, Math.max(1, buds.length))];
    if (bud === undefined) break;
    knots.push(bud.to);
    taken.add(bud.to.join(','));
    ways.add(bud.way).add(bud.back);
  }
  return { knots, ways };
}

/** The cells of the stretch `at`, and of the way out of it to each side it leads on to. */
const cellsOf = (
  game: Game,
  at: Stretch,
  on: ReadonlyArray<readonly [number, number]>,
): number[] => [
  ...ABREAST.flatMap((dy) => ABREAST.map((dx) => cellIn(game, at, dx, dy))),
  ...on.flatMap(([dx, dy]) =>
    ABREAST.map((aside) =>
      cellIn(game, at, dx === 0 ? aside : dx * 2, dy === 0 ? aside : dy * 2),
    ),
  ),
];

/**
 * The cells of a road that comes round to where it began: the way round a
 * tree, two stretches to each side of every knot of it, which never crosses
 * itself whatever tree it is.
 */
export function roadCells(game: Game, world: World): readonly number[] {
  const { knots, ways } = treeOf(game, world);
  return knots.flatMap(([x, y]) =>
    [-1, 1].flatMap((up) =>
      [-1, 1].flatMap((left) => {
        const at: Stretch = [x * 2 + Number(left > 0), y * 2 + Number(up > 0)];
        const on = FOUR_WAYS.filter(([dx, dy]) => {
          const isOutward = dx === left || dy === up;
          if (isOutward) return ways.has([x, y, dx, dy].join(','));
          // To the other stretch of its side, unless a way comes out between them.
          const side = dx === 0 ? [left, 0] : [0, up];
          return !ways.has([x, y, ...side].join(','));
        });
        return cellsOf(game, at, on);
      }),
    ),
  );
}

/** The middles of the stretches of a board's road, one after another. */
function roundOf(game: Game, world: World): readonly number[] {
  const { wall } = game.design.board;
  const [columns, rows] = spanOf(game);
  const isRoad = (cell: number): boolean =>
    cell !== OFF && tileAt(world, cell) !== wall;
  const start = Array.from({ length: columns * rows }, (_, n) =>
    cellIn(game, [n % columns, Math.floor(n / columns)]),
  ).find((cell) => isRoad(cell));
  if (start === undefined) return [];
  const round = [start];
  let [cameX, cameY] = [0, 0];
  for (let at = start; round.length <= columns * rows; ) {
    const [here, backX, backY] = [at, -cameX, -cameY];
    const way = FOUR_WAYS.find(
      ([dx, dy]) =>
        (dx !== backX || dy !== backY) &&
        isRoad(cellBeside(game, here, dx * 2, dy * 2)),
    );
    if (way === undefined) break;
    [cameX, cameY] = way;
    at = cellBeside(game, here, cameX * STRETCH, cameY * STRETCH);
    if (at === start) break;
    round.push(at);
  }
  return round;
}

/** How many of a round's stretches go on from the one at `from` as it does. */
function straightFrom(round: readonly number[], from: number): number {
  const cellAfter = (n: number): number =>
    round[(from + n) % round.length] ?? 0;
  const step = cellAfter(1) - cellAfter(0);
  let long = 1;
  while (
    long < round.length &&
    cellAfter(long + 1) - cellAfter(long) === step
  ) {
    long += 1;
  }
  return long;
}

/**
 * The middles of the stretches of a board's road, in the order that whoever
 * goes round comes to them: it begins well along the longest straight, and
 * goes one way or the other by how the road happens to lie.
 */
function circuitOf(game: Game, world: World): readonly number[] {
  const found = roundOf(game, world);
  if (found.length < 4) return [];
  const isTurned = found.length % 8 === 0;
  const round = isTurned ? found.toReversed() : found;
  const straights = round.map((_, from) => straightFrom(round, from));
  const longest = Math.max(...straights);
  const start = straights.indexOf(longest) + Math.ceil(longest / 2);
  return round.map((_, n) => round[(start + n) % round.length] ?? 0);
}

/** How far along the way round the `nth` of `many` stands: the last of them where it begins. */
const stretchOf = (lap: readonly number[], nth: number, many: number): number =>
  Math.round(((nth + 1) * lap.length) / many) % lap.length;

/** A cell on the road, and the heading of whoever goes round there. */
export type OnRoad = { onCell: number; headed: number };

/** The stretch `at` of the way round, `aside` a cell to one side of its middle or none. */
function onRoad(
  game: Game,
  lap: readonly number[],
  at: number,
  aside: number,
): OnRoad | null {
  const stretch = (n: number) => lap[(n + lap.length) % lap.length];
  const [cell, next] = [stretch(at), stretch(at + 1)];
  if (cell === undefined || next === undefined) return null;
  const isAcross = rowOf(game, cell) === rowOf(game, next);
  return {
    onCell: cell + aside * (isAcross ? game.wide : 1),
    headed: headingOf(
      columnOf(game, next) - columnOf(game, cell),
      rowOf(game, next) - rowOf(game, cell),
    ),
  };
}

/** Where the `nth` of `many` stands along the way round; null on a board that has none. */
export const alongRoad = (
  game: Game,
  world: World,
  nth: number,
  many: number,
): OnRoad | null => {
  const lap = circuitOf(game, world);
  return onRoad(game, lap, stretchOf(lap, nth, Math.max(1, many)), 0);
};

/**
 * Where on the road the `nth` begins, the player being the first and the rest
 * behind them, by turns to the left and to the right. The player comes in
 * again where they last were in the order.
 */
export function startOfRoad(
  game: Game,
  world: World,
  nth: number,
): OnRoad | null {
  const { aim, kinds } = game.design;
  const lap = circuitOf(game, world);
  if (nth > 0 || aim.want !== 'order') {
    const aside = nth === 0 ? 0 : 1 - (nth % 2) * 2;
    return onRoad(game, lap, -Math.ceil(nth / 2), aside);
  }
  const many = Math.max(1, kinds[aim.of]?.stock.count ?? 1);
  const last = (whole(world, AT.next) + many - 1) % many;
  return onRoad(game, lap, stretchOf(lap, last, many), 0);
}
