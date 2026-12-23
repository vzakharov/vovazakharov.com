import {
  type Facet,
  type NumberPlate,
  placed,
  plateFacets,
  type Pose,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import type { Scenery } from '../lib/mesh';
import { numbered } from '../lib/numbered';
import { signOf } from '../lib/palette';
import { letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

/** The texture's height in pixels: the plate's own shape, 512 wide. */
const PLATE_TALL = 154;

/** `room`'s number plate as a canvas to upload, in a bought room's colours. */
function drawNumber(room: Room, copy: string): OffscreenCanvas {
  const { board, ink, price } = signOf(room.n, true);
  const { canvas, write } = letteredBoard(room.n, board, ink, PLATE_TALL);
  write(numbered(copy, room), 64, price, 0.5);
  return canvas;
}

/**
 * The number `plates` in the eye's frame at `pose`, each saying `copy` with its
 * room's number, their facets packed by `paper`.
 */
export const numberBoards = (
  pose: Pose,
  plates: readonly NumberPlate[],
  copy: string,
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  plates.map((plate) => ({
    id: `number/${roomKey(plate.room)}`,
    image: () => drawNumber(plate.room, copy),
    scenery: paper(plateFacets(plate, placed(pose, plate.room))),
  }));
