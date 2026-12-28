import { shownId } from '@/cube/shared/backend-protocol';
import type { Glyph } from '@/cube/shared/lettering';
import {
  CUBLES_MARK,
  formatCubles,
} from '@/cube/entities/cuble/index.node-safe';
import {
  calledAs,
  type Facet,
  isSold,
  type Lots,
  placed,
  type Pose,
  priceOf,
  type Room,
  roomKey,
  type Signed,
  signFacets,
} from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import type { Scenery } from '../lib/mesh';
import { signOf } from '../lib/palette';
import { letteredBoard } from './board-canvas';
import type { Boards } from './board-textures';

/** The offer's copy, which holds what each kind of sign says. */
export type SignCopy = (typeof COPY)['offer'];

/** The widest rows are set, and all of them together, as shares of the board's height. */
const ROW_LEADING = 0.265;
const LETTERED = 0.84;
/** A row's letters in pixels: this share of its leading's. */
const CAP = 0.68;

/** The most letters of a room's sign in one row. */
const ROW_LETTERS = 19;

/** `text` in rows of `ROW_LETTERS` at most, broken after its hyphens. */
export function rowsOf(text: string): string[] {
  const rows: string[] = [];
  for (const part of text.split(/(?<=-)/)) {
    const row = rows.at(-1);
    if (row === undefined || row.length + part.length > ROW_LETTERS)
      rows.push(part);
    else rows[rows.length - 1] = row + part;
  }
  return rows;
}

/**
 * `room`'s sign as a canvas to upload: what it is `called`, in rows where a
 * deep floor's is long, then `title`, then `line` after its `lead`, if any, on
 * the floor's board colour, inked as `sold` says.
 */
function drawBoard(
  room: Room,
  sold: boolean,
  called: string,
  title: string,
  line: string,
  lead?: Glyph,
): OffscreenCanvas {
  const { board, ink, price } = signOf(room.n, sold);
  const { canvas, write } = letteredBoard(room.n, board, ink);
  const names = rowsOf(called);
  const rows = names.length + 2;
  const leading = Math.min(ROW_LEADING, LETTERED / rows);
  const cap = canvas.height * leading * CAP;
  const heightOf = (row: number) => 0.5 + (row - (rows - 1) / 2) * leading;
  for (const [row, text] of names.entries()) {
    write(text, cap, price, heightOf(row));
  }
  write(title.toUpperCase(), cap, ink, heightOf(rows - 2));
  write(line, cap, price, heightOf(rows - 1), { lead });
  return canvas;
}

/**
 * The boards of `signed` in the eye's frame at `pose`, each its own texture, as
 * each says what its room is called, their facets packed by `paper`.
 */
export const signBoards = (
  pose: Pose,
  signed: readonly Signed[],
  { sold }: Lots,
  { signs, owned, called }: SignCopy,
  paper: (facets: readonly Facet[]) => Scenery,
): Boards[] =>
  signed.map(({ room, sign }) => {
    const { kind } = sign;
    const key = roomKey(room);
    const owner = sold.get(key)?.owner ?? '';
    const says = called.replace('{room}', calledAs(room)).toUpperCase();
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
              formatCubles(priceOf('room', room.n)),
              CUBLES_MARK,
            ),
      scenery: paper(signFacets(sign, room, placed(pose, room))),
    };
  });
