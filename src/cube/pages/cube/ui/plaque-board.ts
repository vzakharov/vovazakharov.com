import type { WithKey } from '@/kernel/shared/typings';

import { hsl } from '@/cube/shared/lib/colour';
import {
  type Facet,
  inPlace,
  maintenanceOf,
  placed,
  type Plaque,
  plaqueQuads,
  type Pose,
  type Quad,
  type RolledMaze,
} from '@/cube/entities/world';

import { formatWait } from '../lib/figures';
import type { Scenery } from '../lib/mesh';
import { letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

const SAYS = 'CLOSED FOR MAINTENANCE';

/** The texture's height in pixels: the plank's own shape, 512 wide. */
const PLANK_TALL = 192;

const WOOD = hsl(32, 0.42, 0.58);
const GRAIN = hsl(24, 0.45, 0.32);
const CHALK = hsl(20, 0.25, 0.12);

/** A plaque on floor `n` as a canvas to upload: `SAYS` over `when`, in `hand`. */
function drawPlaque(n: number, hand: number, when: string): OffscreenCanvas {
  const { canvas, write } = letteredBoard(n, WOOD, GRAIN, PLANK_TALL);
  write(SAYS, 40, CHALK, 0.36, { hand });
  write(when, 46, CHALK, 0.7, { hand });
  return canvas;
}

/**
 * The plaques shut at one second: their boards, and `key`, which differs
 * whenever the boards do, so a frame re-uploads them only then. `cords` are in
 * their rooms' own frames, as a frame's moving quads are.
 */
export type Plaques = WithKey & { boards: Boards[]; cords: Quad[] };

const SECOND = 1000;

/**
 * The plaques among `hung` that hang at each instant, as the eye at `pose`
 * sees them, their planks packed by `paper`: one hangs in every face of a
 * portal shut for maintenance, saying when it opens. One second's are worked
 * out once, the countdown moving no faster.
 */
export function plaquesAt(
  rolled: RolledMaze,
  pose: Pose,
  hung: readonly Plaque[],
  paper: (facets: readonly Facet[]) => Scenery,
): (epochMs: number) => Plaques {
  let held: { second: number; plaques: Plaques } | null = null;
  const at = (second: number): Plaques => {
    const ms = second * SECOND;
    const shut = hung.flatMap((plaque) => {
      const maintenance = maintenanceOf(plaque, ms, rolled);
      if (maintenance === null) return [];
      const { until } = maintenance;
      const when =
        until === null ? 'BACK SHORTLY' : `BACK IN ${formatWait(until, ms)}`;
      return [{ plaque, when, ...plaqueQuads(plaque) }];
    });
    const byBoard = Map.groupBy(
      shut,
      ({ plaque: { n, hand }, when }) =>
        `plaque/${String(n)}/${String(hand)}/${when}`,
    );
    const boards = [...byBoard].flatMap(([id, faces]) => {
      const [first] = faces;
      if (first === undefined) return [];
      const {
        plaque: { n, hand },
        when,
      } = first;
      return [
        {
          id,
          image: () => drawPlaque(n, hand, when),
          scenery: paper(
            faces.flatMap(({ plank }) =>
              inPlace([plank], placed(pose, plank.room)),
            ),
          ),
        },
      ];
    });
    return {
      key: [...byBoard.keys()].join(' '),
      boards,
      cords: shut.flatMap(({ cords }) => cords),
    };
  };
  return (epochMs) => {
    const second = Math.floor(epochMs / SECOND);
    if (held?.second !== second) held = { second, plaques: at(second) };
    return held.plaques;
  };
}
