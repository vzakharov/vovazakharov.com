import { dot3, scaled, unit3, type Vec3 } from '@/gpu/shared/view';

import { type Facet, minus, plus } from '@/cube/entities/world';

import type { Relief } from './bulge';

/** How many patches a bulging board is drawn in, across it and up it. */
const PATCHES_ACROSS = 14;
const PATCHES_UP = 20;

/** How far apart a slope is taken over, in the board's widths. */
const STEP = 0.01;

const lengthOf = (edge: Vec3): number => Math.sqrt(dot3(edge, edge));

/** `board` raised off its wall by `relief`, patch by patch, each lit as the curve it is a part of. */
export function raised(board: Facet, relief: Relief): Facet[] {
  const { corners, normal, room } = board;
  const [foot, right, , top] = corners;
  const [across, upward] = [minus(right, foot), minus(top, foot)];
  const [wide, tall] = [lengthOf(across), lengthOf(upward)];
  const [rightward, up] = [unit3(across), unit3(upward)];

  const cornerAt = (i: number, j: number) => {
    const [x, y] = [i / PATCHES_ACROSS, ((1 - j / PATCHES_UP) * tall) / wide];
    const out = relief(x, y);
    const slopeX = (relief(x + STEP, y) - out) / STEP;
    const slopeDown = (relief(x, y + STEP) - out) / STEP;
    const at = plus(
      plus(foot, scaled(across, i / PATCHES_ACROSS)),
      plus(scaled(upward, j / PATCHES_UP), scaled(normal, out * wide)),
    );
    const faces: Vec3 = unit3(
      plus(normal, plus(scaled(rightward, -slopeX), scaled(up, slopeDown))),
    );
    return {
      at,
      faces,
      printed: [i / PATCHES_ACROSS, 1 - j / PATCHES_UP] as const,
    };
  };
  const grid = Array.from({ length: PATCHES_UP + 1 }, (_, j) =>
    Array.from({ length: PATCHES_ACROSS + 1 }, (__, i) => cornerAt(i, j)),
  );
  return grid.slice(1).flatMap((over, j) =>
    over.slice(1).flatMap((c, i) => {
      const [a, b, d] = [grid[j]?.[i], grid[j]?.[i + 1], over[i]];
      if (a === undefined || b === undefined || d === undefined) return [];
      return [
        {
          corners: [a.at, b.at, c.at, d.at],
          normal,
          normals: [a.faces, b.faces, c.faces, d.faces],
          printed: [a.printed, b.printed, c.printed, d.printed],
          room,
        },
      ];
    }),
  );
}
