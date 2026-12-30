import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Sheet } from '@/cube/shared/backend-protocol';
import {
  bounds,
  LATIN,
  mapped,
  measure,
  paintStrokes,
  placedAt,
  type Polyline,
  strokes,
} from '@/cube/shared/lettering';
import {
  arrivedOn,
  roomKey,
  SHEET_SIZE,
  sheetKey,
  TICKET,
} from '@/cube/entities/world';

import { drawSheet, type Paints, type Print } from '../../../paper';

const NUMBER_LONG = 5;

const Ticket = roll.struct({
  number: roll.pick(10 ** NUMBER_LONG),
  /** What tells its paper from that of any sheet that blows about. */
  paper: roll.pick(2 ** 21),
});

const word = pathHash('0');
const rolledFor = (cubon: string) =>
  rollWith(Ticket, (path) => word(`cube/cubons/${cubon}/ticket/${path}`));

const NOWHERE = roomKey(arrivedOn(1));

/** The paper the cubon of ID `cubon` is on, creased as no sheet a player finds is. */
export const cubonPaper = (cubon: string): Sheet => ({
  room: NOWHERE,
  beat: -1 - rolledFor(cubon).paper,
});

/** The number on the cubon of ID `cubon`. */
export const numberOn = (cubon: string): string =>
  String(rolledFor(cubon).number).padStart(NUMBER_LONG, '0');

/** A ticket as it is laid out: from its bottom left corner, y up. */
export const TICKET_WIDE = 700;
export const TICKET_TALL = (TICKET_WIDE * TICKET.tall) / SHEET_SIZE.wide;
const NOTCH = (TICKET_WIDE * TICKET.notch) / SHEET_SIZE.wide;
/** How far in from its edges the border is, and from either end the line one tears it along. */
const BORDER = 24;
export const TORN_AT = 118;

const INK = 'rgb(35 33 29)';
/** The colour of the card, over paper. */
const CARD = 'rgb(239 201 47 / 62%)';

/** Lines of print, and the width of the nib they are in. */
type Lettered = readonly [lines: readonly Polyline[], nib: number];

/** `text` with its ink in the middle of the origin, across; a capital `cap` tall stands on it, `spaced` ems from the next. */
function lettered(
  text: string,
  cap: number,
  weight: number,
  spaced: number,
): Lettered {
  const set: Polyline[] = [];
  let pen = 0;
  for (const char of text) {
    set.push(...placedAt(strokes(char, LATIN), 1, pen));
    pen += measure(char, LATIN) + spaced;
  }
  const [left, , right] = bounds(set);
  return [placedAt(set, cap, (-(left + right) / 2) * cap), weight * cap];
}

/** What it says in the middle, each line on its own height. */
const TERMS = [
  { said: lettered('GOOD FOR', 28, 0.12, 0.16), base: 351 },
  { said: lettered('CUBON', 86, 0.18, 0), base: 207 },
  { said: lettered('ONE DRAWING', 28, 0.12, 0.16), base: 121 },
].map(
  ({ said: [lines, nib], base }): Lettered => [
    placedAt(lines, 1, TICKET_WIDE / 2, base),
    nib,
  ],
);

/** All the lettering on the ticket of number `number`, which is at both ends, read from outside. */
export function lettersOn(number: string): readonly Lettered[] {
  const cap = 26;
  const [lines, nib] = lettered(number, cap, 0.13, 0.2);
  /** How far in from its end the number stands, and how far up. */
  const [base, middle] = [(BORDER + TORN_AT + cap) / 2 + 5, TICKET_TALL / 2];
  return [
    ...TERMS,
    [mapped(lines, ([x, y]) => [base - y, middle + x]), nib],
    [mapped(lines, ([x, y]) => [TICKET_WIDE - base + y, middle - x]), nib],
  ];
}

type Context = Parameters<Paints>[0];

/** Goes round the ticket `inset` from its edges, by a round notch of `radius` about each corner. */
function goRound(context: Context, inset: number, radius: number): void {
  const [right, bottom] = [TICKET_WIDE - inset, TICKET_TALL - inset];
  const corners = [
    [right, inset],
    [right, bottom],
    [inset, bottom],
    [inset, inset],
  ] as const;
  context.beginPath();
  for (const [i, [x, y]] of corners.entries()) {
    const from = Math.PI * (1 + i / 2);
    context.arc(x, y, radius, from, from - Math.PI / 2, true);
  }
  context.closePath();
}

/** Has `paint` work in the ticket's units, y down, on a canvas `width` pixels wide. */
function inUnits(context: Context, width: number, paint: () => void): void {
  context.save();
  context.scale(width / TICKET_WIDE, width / TICKET_WIDE);
  paint();
  context.restore();
}

/** The bare card, on the paper of key `sheet`. */
const cardOf =
  (sheet: string): Paints =>
  (context, { width, height }) => {
    const whole = (width * SHEET_SIZE.long) / SHEET_SIZE.wide;
    drawSheet(context, { width, height: whole }, sheet);
    context.fillStyle = CARD;
    context.fillRect(0, 0, width, height);
  };

const tickets = memo<Print>(32);

/**
 * The cubon of ID `cubon`: a cloakroom ticket, printed in black on card of one
 * colour, a number of its own at both ends.
 */
export const ticketOf = (cubon: string): Print =>
  tickets(cubon, () => {
    const card = cardOf(sheetKey(cubonPaper(cubon)));
    const letters = lettersOn(numberOn(cubon));
    return {
      cut: TICKET,
      back: card,
      face: (context, sized) => {
        card(context, sized);
        inUnits(context, sized.width, () => {
          for (const [lines, nib] of letters) {
            paintStrokes(context, lines, {
              leftPixel: 0,
              baseline: TICKET_TALL,
              pixelsPerUnit: 1,
              nibPixels: nib,
              inkColour: INK,
            });
          }
          context.lineWidth = 4;
          goRound(context, BORDER, NOTCH + 4);
          context.stroke();
          // Holes, to tear it along.
          context.lineWidth = 5;
          context.setLineDash([0, 13]);
          context.beginPath();
          for (const x of [TORN_AT, TICKET_WIDE - TORN_AT]) {
            context.moveTo(x, 44);
            context.lineTo(x, TICKET_TALL - 44);
          }
          context.stroke();
          context.setLineDash([]);
        });
      },
    };
  });

/** Draws the face of the cubon of ID `cubon` by itself, nothing where its corners are cut away. */
export const ticketPicture =
  (cubon: string): Paints =>
  (context, sized) => {
    context.save();
    inUnits(context, sized.width, () => {
      goRound(context, 0, NOTCH);
    });
    context.clip();
    ticketOf(cubon).face(context, sized);
    context.restore();
  };
