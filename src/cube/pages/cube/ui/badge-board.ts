import { hsl } from '@/cube/shared/lib/colour';
import type { Facet } from '@/cube/entities/world';
import { type Badge, BADGE_SHAPE } from '@/cube/features/happenings';

import type { Scenery } from '../lib/mesh';
import { BOARD_WIDE, letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

/** The floor a badge is lettered as on: the first, so that it says the same wherever it is worn. */
const LETTERED_ON = 1;

const ENAMEL = hsl(218, 0.4, 0.17);
const BRASS = hsl(42, 0.5, 0.55);
const IVORY = hsl(44, 0.6, 0.92);

/** How tall the letters are where the name leaves room for it, as a share of the badge's height. */
const CAP = 0.5;

/** A badge as a canvas to upload: `says` in ivory on enamel, in a brass edge. */
function drawBadge(says: string): OffscreenCanvas {
  const { canvas, write } = letteredBoard(
    LETTERED_ON,
    ENAMEL,
    BRASS,
    Math.round(BOARD_WIDE / BADGE_SHAPE),
  );
  write(says, canvas.height * CAP, IVORY, 0.5);
  return canvas;
}

/**
 * The faces of `badges`, one texture for each name, their facets packed by
 * `paper`.
 */
export const badgeBoards = (
  badges: readonly Badge[],
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  [...Map.groupBy(badges, ({ says }) => says)].map(([says, worn]) => ({
    id: `badge/${says}`,
    image: () => drawBadge(says),
    scenery: paper(worn.map(({ face }) => face)),
    fades: true,
  }));
