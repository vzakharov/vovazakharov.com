import type { Glyph } from '@/cube/shared/lettering';
import {
  type Facet,
  isSold,
  type Lots,
  placed,
  type Pose,
  priceOf,
  type Room,
  roomKey,
  roomNumber,
  type Signed,
  signFacets,
} from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { CUBLES_MARK } from '../lib/cubles-mark';
import { formatCubles } from '../lib/figures';
import type { Scenery } from '../lib/mesh';
import { signOf } from '../lib/palette';
import { shownId } from '../lib/public-id';
import { letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

/** The offer's copy, which holds what each kind of sign says. */
export type SignCopy = (typeof COPY)['offer'];

/**
 * `room`'s sign as a canvas to upload: its number, `title` and `line`, `lead`
 * before that if given, on the floor's board colour, inked as `sold` says.
 */
function drawBoard(
  room: Room,
  sold: boolean,
  number: string,
  title: string,
  line: string,
  lead?: Glyph,
): OffscreenCanvas {
  const { board, ink, price } = signOf(room.n, sold);
  const { canvas, write } = letteredBoard(room.n, board, ink);
  write(number, 42, price, 0.24);
  write(title.toUpperCase(), 46, ink, 0.5);
  write(line, 46, price, 0.77, { lead });
  return canvas;
}

/**
 * The boards of `signed` in the eye's frame at `pose`, each its own texture, as
 * each says its room's number, their facets packed by `paper`.
 */
export const signBoards = (
  pose: Pose,
  signed: readonly Signed[],
  { sold }: Lots,
  { signs, owned, number }: SignCopy,
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  signed.map(({ room, sign }) => {
    const { kind } = sign;
    const key = roomKey(room);
    const owner = sold.get(key)?.owner ?? '';
    const says = number
      .replace('{number}', String(roomNumber(room)))
      .toUpperCase();
    return {
      id: `sign/${key}/${isSold(kind) ? owner : kind}`,
      image: isSold(kind)
        ? () => drawBoard(room, true, says, owned, shownId(owner))
        : () =>
            drawBoard(
              room,
              false,
              says,
              signs[kind],
              formatCubles(priceOf(room.n)),
              CUBLES_MARK,
            ),
      scenery: paper(signFacets(sign, room, placed(pose, room))),
    };
  });
