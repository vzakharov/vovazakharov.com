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

/** The most letters of a room's number in one row. */
const ROW_LETTERS = 18;

/** The widest rows are set, and all of them together, as shares of the board's height. */
const ROW_LEADING = 0.265;
const LETTERED = 0.84;
/** A row's letters in pixels: this share of its leading's. */
const CAP = 0.68;

/** `text` in as few rows of `ROW_LETTERS` as hold it, all but the last as long. */
function rowsOf(text: string): string[] {
  const long = Math.ceil(text.length / Math.ceil(text.length / ROW_LETTERS));
  return Array.from({ length: Math.ceil(text.length / long) }, (_, i) =>
    text.slice(i * long, (i + 1) * long),
  );
}

/**
 * `room`'s sign as a canvas to upload: its number, in rows where a deep floor's
 * is long, then `title` and `line`, `lead` before that if given, on the floor's
 * board colour, inked as `sold` says.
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
  const numbers = rowsOf(number);
  const rows = numbers.length + 2;
  const leading = Math.min(ROW_LEADING, LETTERED / rows);
  const cap = canvas.height * leading * CAP;
  const heightOf = (row: number) => 0.5 + (row - (rows - 1) / 2) * leading;
  for (const [row, text] of numbers.entries()) {
    write(text, cap, price, heightOf(row));
  }
  write(title.toUpperCase(), cap, ink, heightOf(rows - 2));
  write(line, cap, price, heightOf(rows - 1), { lead });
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
