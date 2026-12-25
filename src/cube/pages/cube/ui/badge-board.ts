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
const BACKDROP = hsl(199, 0.27, 0.65);
const PLASTIC = hsl(49, 0.31, 0.93);
const SHADE = hsl(51, 0.11, 0.76);

/** How tall the strip along the top is, and the letters where the name leaves room for them, as shares of the card's height. */
const STRIPED = 0.17;
const CAP = 0.25;

/** Where the middles of a name's lines are, as shares of the card's height. */
const LINES = { 1: [0.59], 2: [0.44, 0.74] } as const;

/** Where the name goes across the card, in pixels: right of the photo. */
const NAMED = [186, 488] as const;

/**
 * An ID photo of whoever wears the badge, in pixels of the card: the head and
 * shoulders every player has, so that one photo is a true likeness of all.
 */
function drawPhoto(block: ReturnType<typeof letteredBoard>['block']) {
  block(BACKDROP, 30, 84, 140, 206);
  block(PLASTIC, 68, 122, 64, 78);
  block(SHADE, 120, 122, 12, 78);
  block(SHADE, 68, 200, 64, 10);
  block(PLASTIC, 42, 210, 116, 80);
}

/**
 * A badge's card as a canvas to upload: a strip of colour, and under it the
 * wearer's photo and `says` in the script of floor `n`, broken after its
 * hyphen to keep the letters large enough to read.
 */
function drawBadge(says: string, n: number): OffscreenCanvas {
  const { canvas, fill, block, write } = letteredBoard(
    n,
    LAMINATE,
    RIM,
    Math.round(BOARD_WIDE / BADGE_SHAPE),
  );
  fill(STRIP, STRIPED);
  drawPhoto(block);
  const [first = '', rest] = says.split('-');
  const lines = rest === undefined ? [first] : [`${first}-`, rest];
  const heights = rest === undefined ? LINES[1] : LINES[2];
  for (const [at, height] of heights.entries()) {
    write(lines[at] ?? '', canvas.height * CAP, INK, height, {
      span: NAMED,
    });
  }
  return canvas;
}

/**
 * The faces of `badges`, their facets packed by `paper`: one texture for each
 * name on each floor, since a portal can show two floors at once.
 */
export const badgeBoards = (
  badges: readonly Badge[],
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
<<<<<<< HEAD
  [...Map.groupBy(badges, ({ says }) => says)].map(([says, worn]) => ({
    id: `badge/${says}`,
    image: () => drawBadge(says),
    scenery: paper(worn.map(({ face }) => face)),
  }));
=======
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
>>>>>>> origin/claude/cube-keeping-8EhGS
