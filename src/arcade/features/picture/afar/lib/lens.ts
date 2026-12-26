import { type Canvas, cycled, screenAt, type Spot, TURN } from '../../canvas';
import { INK } from '../../colour';
import type { Looping } from '../../kit';
import {
  FACES,
  type Lofty,
  type Sighting,
  type Terrain,
  type Walled,
} from '../../staging';

/** An eye over the board. */
export type Camera = Lofty & {
  /** Which way it looks, as a step of one across and down. */
  ahead: Spot;
  /** How many dots across a cell is at one cell off. */
  lens: number;
  /** Where on the canvas all that goes straight ahead comes to: on its horizon. */
  vanishing: Spot;
};

/** How far round from north `camera` looks, in turns, clockwise. */
export const turnOf = ({ ahead }: Camera): number =>
  Math.atan2(ahead.x, -ahead.y) / TURN;

/** What is nearer than this is behind the eye. */
const NEAREST = 0.3;

export function sightBy(camera: Camera, farthest: number): Sighting {
  const { x, y, ahead, loft, lens, vanishing } = camera;
  const turn = -turnOf(camera) * TURN;
  return (atX, atY, high) => {
    const [dx, dy] = [atX - x, atY - y];
    const far = dx * ahead.x + dy * ahead.y;
    if (far < NEAREST || far > farthest) return null;
    const aside = dy * ahead.x - dx * ahead.y;
    const across = lens / far;
    return {
      x: vanishing.x + aside * across,
      y: vanishing.y + (loft - high) * across,
      across,
      distance: far,
      turn,
    };
  };
}

/** How deep the board itself is, in cells, where its rim is seen. */
const SLAB = 0.7;

/** A field seen by an eye that makes nothing out past so many cells. */
export type Lensed = Walled & { farthest: number };

type Cast = Lensed &
  Looping & {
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
  depths: Float32Array,
  surface: Terrain,
  camera: Camera,
  { field, goes, wallsTall, farthest, isHazy }: Cast,
): void {
  const { x: eyeX, y: eyeY, ahead, loft, lens, vanishing } = camera;
  const { x: middle, y: horizon } = vanishing;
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
      [eyeX, dirX, wide, goes.across, true],
      [eyeY, dirY, tall, goes.along, false],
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
    let cellX = Math.floor(eyeX + dirX * nudge);
    let cellY = Math.floor(eyeY + dirY * nudge);
    const [stepX, stepY] = [dirX > 0 ? 1 : -1, dirY > 0 ? 1 : -1];
    const gapX = Math.abs(1 / dirX);
    const gapY = Math.abs(1 / dirY);
    let nextX =
      dirX === 0 ? far + farthest : (cellX + Number(dirX > 0) - eyeX) / dirX;
    let nextY =
      dirY === 0 ? far + farthest : (cellY + Number(dirY > 0) - eyeY) / dirY;
    let before = far > 0.1 ? -SLAB : 0;
    let last = foot;
    while (far < end && last > field.y) {
      const leaves = Math.min(nextX, nextY, end);
      const boardX = cycled(cellX, wide);
      const boardY = cycled(cellY, tall);
      const isTall = talls[boardY * wide + boardX] === 1;
      const top = isTall ? wallsTall : 0;
      const size = lens / far;
      if (top > before) {
        const from = Math.max(
          field.y,
          Math.round(horizon + (loft - top) * size),
        );
        const to = Math.min(last, Math.round(horizon + (loft - before) * size));
        const hitX = eyeX + dirX * far;
        const hitY = eyeY + dirY * far;
        const along = isAcross
          ? hitY - Math.floor(hitY)
          : hitX - Math.floor(hitX);
        const isHidden = surface.isDark(hitX, hitY);
        const shades = FACES[isAcross ? 1 : 0];
        for (let y = from; y < to; y += 1) {
          const over = loft - (y + 0.5 - horizon) / size;
          let ink: number = INK.sky + 5;
          if (over >= 0) {
            const down = Math.min(0.99, Math.max(0, 1 - over / wallsTall));
            const own = surface.inkAt(boardX, boardY, along, down);
            ink = (own & ~7) + (shades[own & 7] ?? 0);
          }
          const at = y * across + column;
          dots[at] = isHidden ? INK.black : ink;
          depths[at] = far;
        }
        last = Math.min(last, from);
      }
      if (loft > top) {
        const reach = (loft - top) * lens;
        const from = Math.max(field.y, Math.round(horizon + reach / leaves));
        const to = Math.min(last, Math.round(horizon + reach / far));
        for (let y = to - 1; y >= from; y -= 1) {
          const off = reach / (y + 0.5 - horizon);
          const x = eyeX + dirX * off;
          const down = eyeY + dirY * off;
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
