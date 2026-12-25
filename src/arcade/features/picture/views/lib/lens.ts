import {
  type Box,
  type Canvas,
  modulo,
  screenAt,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';
import type { Goes } from '../../kit';
import type { Sight } from '../model/sight';
import type { Depths } from './stand';
import type { Surface } from './surface';

/** An eye over the board. */
export type Camera = Spot & {
  /** Which way it looks, as a step of one across and down. */
  ahead: Spot;
  /** How many cells it is over the board. */
  high: number;
  /** How many dots across a cell is at one cell off. */
  lens: number;
  /** Where on the canvas its middle and its horizon are. */
  middle: number;
  horizon: number;
};

/** What is nearer than this is behind the eye. */
const NEAREST = 0.3;

export const sightBy =
  (
    { x, y, ahead, high, lens, middle, horizon }: Camera,
    farthest: number,
  ): Sight =>
  (atX, atY, over) => {
    const [dx, dy] = [atX - x, atY - y];
    const far = dx * ahead.x + dy * ahead.y;
    if (far < NEAREST || far > farthest) return null;
    const aside = dy * ahead.x - dx * ahead.y;
    const size = lens / far;
    return {
      x: middle + aside * size,
      y: horizon + (high - over) * size,
      size,
      far,
    };
  };

/** What a wall's face is in, by what its top is: a step darker, and another on the sides that look east and west. */
const FACES = [
  [0, 2, 2, 1, 5, 5, 6, 3],
  [0, 5, 5, 2, 5, 6, 6, 2],
] as const;

/** How deep the board itself is, in cells, where its rim is seen. */
const SLAB = 0.7;

type Cast = {
  field: Box;
  goes: Goes;
  /** How tall what stands is, in cells. */
  walls: number;
  farthest: number;
  /** Whether what is far off is lost in a haze. */
  isHazy: boolean;
};

/**
 * Paints the board as `camera` sees it, a column of dots at a time: a ray goes
 * from cell to cell away from the eye, and each cell adds its face and its top
 * over what is already there. `depths` is left holding how far each dot is.
 */
export function castBoard(
  canvas: Canvas,
  depths: Depths,
  surface: Surface,
  camera: Camera,
  { field, goes, walls, farthest, isHazy }: Cast,
): void {
  const { ahead, high, lens, middle, horizon } = camera;
  const { wide, tall, talls } = surface;
  const { dots, wide: across } = canvas;
  const foot = field.y + field.tall;
  for (let column = field.x; column < field.x + field.wide; column += 1) {
    const aside = (column + 0.5 - middle) / lens;
    const dirX = ahead.x - ahead.y * aside;
    const dirY = ahead.y + ahead.x * aside;
    // Where the ray comes over the board, and where it leaves it.
    let [far, end] = [0.02, farthest];
    let isAcross = false;
    for (const [from, dir, most, isRound, isX] of [
      [camera.x, dirX, wide, goes.across, true],
      [camera.y, dirY, tall, goes.along, false],
    ] as const) {
      if (isRound) continue;
      if (dir === 0) {
        if (from < 0 || from >= most) end = 0;
        continue;
      }
      const [one, other] = [-from / dir, (most - from) / dir];
      const enters = Math.min(one, other);
      if (enters > far) [far, isAcross] = [enters, isX];
      end = Math.min(end, Math.max(one, other));
    }
    if (far >= end) continue;
    const nudge = far + 1e-4;
    let cellX = Math.floor(camera.x + dirX * nudge);
    let cellY = Math.floor(camera.y + dirY * nudge);
    const [stepX, stepY] = [dirX > 0 ? 1 : -1, dirY > 0 ? 1 : -1];
    const gapX = Math.abs(1 / dirX);
    const gapY = Math.abs(1 / dirY);
    let nextX =
      dirX === 0
        ? far + farthest
        : (cellX + Number(dirX > 0) - camera.x) / dirX;
    let nextY =
      dirY === 0
        ? far + farthest
        : (cellY + Number(dirY > 0) - camera.y) / dirY;
    let before = far > 0.1 ? -SLAB : 0;
    let last = foot;
    while (far < end && last > field.y) {
      const leaves = Math.min(nextX, nextY, end);
      const boardX = modulo(cellX, wide);
      const boardY = modulo(cellY, tall);
      const isTall = talls[boardY * wide + boardX] === 1;
      const top = isTall ? walls : 0;
      const size = lens / far;
      if (top > before) {
        const from = Math.max(
          field.y,
          Math.round(horizon + (high - top) * size),
        );
        const to = Math.min(last, Math.round(horizon + (high - before) * size));
        const hitX = camera.x + dirX * far;
        const hitY = camera.y + dirY * far;
        const along = isAcross
          ? hitY - Math.floor(hitY)
          : hitX - Math.floor(hitX);
        const isHidden = surface.isDark(hitX, hitY);
        const shades = FACES[isAcross ? 1 : 0];
        for (let y = from; y < to; y += 1) {
          const over = high - (y + 0.5 - horizon) / size;
          let ink: number = INK.sky + 5;
          if (over >= 0) {
            const down = Math.min(0.99, Math.max(0, 1 - over / walls));
            const own = surface.inkAt(boardX, boardY, along, down);
            ink = (own & ~7) + (shades[own & 7] ?? 0);
          }
          const at = y * across + column;
          dots[at] = isHidden ? INK.black : ink;
          depths[at] = far;
        }
        last = Math.min(last, from);
      }
      if (high > top) {
        const reach = (high - top) * lens;
        const from = Math.max(field.y, Math.round(horizon + reach / leaves));
        const to = Math.min(last, Math.round(horizon + reach / far));
        for (let y = to - 1; y >= from; y -= 1) {
          const off = reach / (y + 0.5 - horizon);
          const x = camera.x + dirX * off;
          const down = camera.y + dirY * off;
          const at = y * across + column;
          depths[at] = off;
          if (surface.isDark(x, down)) {
            dots[at] = INK.black;
            continue;
          }
          const inX = Math.min(0.999, Math.max(0, x - cellX));
          const inY = Math.min(0.999, Math.max(0, down - cellY));
          const ink = surface.inkAt(boardX, boardY, inX, inY);
          const haze = isHazy ? (off / farthest) * 1.6 - 0.75 : 0;
          if (ink !== 0 && haze <= screenAt(column, y)) dots[at] = ink;
        }
        last = Math.min(last, from);
      } else break;
      before = top;
      far = leaves;
      isAcross = nextX < nextY;
      if (isAcross) {
        nextX += gapX;
        cellX += stepX;
      } else {
        nextY += gapY;
        cellY += stepY;
      }
    }
  }
}
