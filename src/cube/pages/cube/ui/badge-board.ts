import { hsl } from '@/cube/shared/lib/colour';
import type { Facet } from '@/cube/entities/world';
import { type Badge, BADGE_SHAPE } from '@/cube/features/happenings';

import type { Scenery } from '../lib/mesh';
import { BOARD_WIDE, letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

const LAMINATE = hsl(48, 0.12, 0.93);
const RIM = hsl(210, 0.05, 0.72);
const STRIP = hsl(205, 0.22, 0.48);
const INK = hsl(215, 0.2, 0.16);

/** How tall the strip along the top is, and the letters where the name leaves room for them, as shares of the card's height. */
const STRIPED = 0.17;
const CAP = 0.22;

/** Where the middles of a name's lines are, as shares of the card's height. */
const LINES = { 1: [0.6], 2: [0.45, 0.75] } as const;

/**
 * A badge's card as a canvas to upload: a strip of colour, and `says` under it
 * in the script of floor `n`, broken after its hyphen, as a card so small has
 * no room for letters that can be read otherwise.
 */
function drawBadge(says: string, n: number): OffscreenCanvas {
  const { canvas, fill, write } = letteredBoard(
    n,
    LAMINATE,
    RIM,
    Math.round(BOARD_WIDE / BADGE_SHAPE),
  );
  fill(STRIP, STRIPED);
  const [first = '', rest] = says.split('-');
  const lines = rest === undefined ? [first] : [`${first}-`, rest];
  const heights = rest === undefined ? LINES[1] : LINES[2];
  for (const [at, height] of heights.entries()) {
    write(lines[at] ?? '', canvas.height * CAP, INK, height);
  }
  return canvas;
}

/**
 * The faces of `badges`, one texture for each name on each floor, which a
 * portal can show two of, their facets packed by `paper`.
 */
export const badgeBoards = (
  badges: readonly Badge[],
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  [
    ...Map.groupBy(
      badges,
      ({ says, face }) => `badge/${String(face.room.n)}/${says}`,
    ),
  ].flatMap(([id, worn]) => {
    const [first] = worn;
    if (first === undefined) return [];
    return {
      id,
      image: () => drawBadge(first.says, first.face.room.n),
      scenery: paper(worn.map(({ face }) => face)),
      fades: true,
    };
  });
