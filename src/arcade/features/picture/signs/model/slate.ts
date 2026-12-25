import { type Box, type Canvas, dot, fill, line, polygon } from '../../canvas';

/** A square to draw a sign in, its sides from 0 to 1 whatever dots it has. */
export type Slate = {
  /** How many dots its lesser side has. */
  side: number;
  seconds: number;
  disc: (x: number, y: number, reach: number, ink: number) => void;
  /** A box about its middle. */
  bar: (x: number, y: number, wide: number, tall: number, ink: number) => void;
  /** Filled, its corners as `x, y, x, y…`. */
  shape: (corners: readonly number[], ink: number) => void;
  line: (
    from: readonly [number, number],
    to: readonly [number, number],
    ink: number,
  ) => void;
};

export function slateOn(canvas: Canvas, box: Box, seconds: number): Slate {
  const { wide, tall } = box;
  const across = (x: number): number => box.x + x * wide;
  const down = (y: number): number => box.y + y * tall;
  return {
    side: Math.min(wide, tall),
    seconds,
    disc: (x, y, reach, ink) => {
      const [middleX, middleY] = [across(x), down(y)];
      const [reachX, reachY] = [reach * wide, reach * tall];
      for (
        let row = Math.floor(middleY - reachY);
        row <= middleY + reachY;
        row += 1
      ) {
        for (
          let column = Math.floor(middleX - reachX);
          column <= middleX + reachX;
          column += 1
        ) {
          const dx = (column + 0.5 - middleX) / reachX;
          const dy = (row + 0.5 - middleY) / reachY;
          if (dx * dx + dy * dy <= 1) dot(canvas, column, row, ink);
        }
      }
    },
    bar: (x, y, across01, down01, ink) => {
      const [fullWide, fullTall] = [
        Math.max(1, Math.round(across01 * wide)),
        Math.max(1, Math.round(down01 * tall)),
      ];
      fill(
        canvas,
        {
          x: Math.round(across(x) - fullWide / 2),
          y: Math.round(down(y) - fullTall / 2),
          wide: fullWide,
          tall: fullTall,
        },
        ink,
      );
    },
    shape: (corners, ink) => {
      const points = corners.flatMap((x, n) =>
        n % 2 === 0 ? [{ x: across(x), y: down(corners[n + 1] ?? 0) }] : [],
      );
      polygon(canvas, points, ink);
    },
    line: (from, to, ink) => {
      line(
        canvas,
        { x: across(from[0]), y: down(from[1]) },
        { x: across(to[0]), y: down(to[1]) },
        ink,
      );
    },
  };
}

/** How the signs of one machine are drawn. */
export type Drawn = {
  /** Which ways a stick can be pushed there, each a step across and down. */
  ways: ReadonlyArray<readonly [number, number]>;
  /** Whether what is read first is on the right. */
  isBack: boolean;
  /** Whether no more than their edges are drawn. */
  isWire: boolean;
};

export type Drawer = (slate: Slate, drawn: Drawn) => void;

/** Goes from 0 to 1 and again, `every` seconds. */
export const lap = (seconds: number, every: number): number =>
  (seconds / every) % 1;

export const TURN = 2 * Math.PI;
