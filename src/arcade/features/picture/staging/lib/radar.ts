import { type Design, isSeenInPart, YOU } from '@/arcade/entities/game';

import { type Canvas, fill, frame, type Spot } from '../../canvas';
import { CRUMB } from '../../cast';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Shown } from './actors';

/** How many dots a cell is on a radar of a glass that has enough of them. */
export const radarSideOf = ({ board }: Design): number =>
  isSeenInPart(board) ? 1 : 2;

/** Paints all of the board, `side` dots to a cell, its corner at `at`; in the dark no more than the player. */
export function layRadar(
  canvas: Canvas,
  kit: Kit,
  { scene, actors }: Shown,
  at: Spot,
  side: number,
): void {
  const { palette, cast, design, isWire } = kit;
  const { wide, tall } = design.board;
  const map = {
    x: Math.round(at.x),
    y: Math.round(at.y),
    wide: wide * side + 2,
    tall: tall * side + 2,
  };
  fill(canvas, map, INK.black);
  frame(canvas, map, INK.dim);
  const isDark = design.laws.litWithin > 0;
  const [left, top] = [map.x + 1, map.y + 1];
  for (const [cell, kind] of scene.world.tiles.entries()) {
    if (kind === 0 || isDark || cast[kind]?.reach === CRUMB) continue;
    const isLaid = cast[kind]?.texture !== null;
    fill(
      canvas,
      {
        x: left + (cell % wide) * side,
        y: top + Math.floor(cell / wide) * side,
        wide: isWire ? 1 : side,
        tall: isWire ? 1 : side,
      },
      palette.rowOf(kind) * 8 + (isLaid ? 2 : 1),
    );
  }
  for (const { x, y, inkRow, member } of actors) {
    const isYou = member.id === YOU;
    if (isDark && !isYou) continue;
    const size = isWire && !isYou ? 1 : Math.max(2, side);
    fill(
      canvas,
      {
        x: left + Math.round(x * side - size / 2),
        y: top + Math.round(y * side - size / 2),
        wide: size,
        tall: size,
      },
      isYou ? INK.white : inkRow * 8 + 1,
    );
  }
}
