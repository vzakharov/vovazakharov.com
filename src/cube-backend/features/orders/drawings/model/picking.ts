import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD:src/cube-backend/app/live/jotting.ts
import type { Command, Drawing, Inked } from '@/cube/shared/backend-protocol';
=======
import type { Command } from '@/cube/shared/backend-protocol';
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/features/orders/drawings/model/picking.ts
import {
  purchaseOfPen,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
<<<<<<< HEAD:src/cube-backend/app/live/jotting.ts
import { pensFor, pinPriceOf } from '@/cube/features/cubons';
import { sheetIn } from '@/cube/features/happenings';
=======
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/features/orders/drawings/model/picking.ts

import {
  bought,
  type Floor,
  isBy,
  type Ready,
  settingAt,
  WIRE_S,
} from '../../floor';

/** Has the sheet of paper loose in `room` join a player's others. */
async function pickingSheet(room: Room, floor: Floor): Promise<Ready> {
  const { ledger, altered, write, sheetIn } = floor;
  const setting = await settingAt(room);
  return (orderer) => {
    const { account, at, epochMs } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { sheets } = altered();
    const now = epochMs / 1000;
    const loose =
      sheetIn(setting, room.n, now, sheets) ??
      sheetIn(setting, room.n, now - WIRE_S, sheets);
    if (loose === null) return 'nothing-there';
    const receipt = bought(floor, orderer, ['haunted-sheet', room.n]);
    if (typeof receipt === 'string') return receipt;
    const sheet = { room: roomKey(room), ...pick(loose, 'beat') };
    const pocket = ledger.pocketOf(account);
    const hauntedSheets = [...(pocket.hauntedSheets ?? []), sheet];
    write({ ...pocket, hauntedSheets });
    write({ about: 'haunted-sheet', ...sheet, receipt });
    return null;
  };
}

/**
 * Has the pen of `room` join a player's others. Each player takes their first
 * for themselves, as they do their first matchbox, and nothing but the pen
 * they then have says that they did.
 */
async function pickingPen(room: Room, floor: Floor): Promise<Ready> {
  const { ledger, altered, write, penIn } = floor;
  const pen = penIn(await settingAt(room));
  const key = roomKey(room);
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    if (pen === null) return 'nothing-there';
    const { pens = [] } = ledger.pocketOf(account);
    const isWelcome = pen.isWelcome === true;
    const isTaken = isWelcome
      ? pens.some((own) => own.room === key)
      : altered().pens.has(key);
    if (isTaken) return 'nothing-there';
    const receipt = bought(floor, orderer, purchaseOfPen(pen));
    if (typeof receipt === 'string') return receipt;
    const found = { room: key, ...pick(pen, 'kind', 'ink') };
    write({ ...ledger.pocketOf(account), pens: [...pens, found] });
    if (!isWelcome) write({ about: 'pen', room: key, receipt });
    return null;
  };
}

/** Has what a room holds to draw on or with be a player's. */
export async function picking(
  { what, room: key }: Extract<Command, { do: 'pick' }>,
  floor: Floor,
): Promise<Ready> {
  const room = roomAt(key);
  return what === 'haunted-sheet'
    ? pickingSheet(room, floor)
    : pickingPen(room, floor);
}
<<<<<<< HEAD:src/cube-backend/app/live/jotting.ts

/** What tells one pen's line from another's. */
const lineOf = ({ kind, ink }: Inked): string => `${kind}/${String(ink)}`;

/** Whether all of `strokes` can have been drawn with `pens`. */
function isDrawnWith(pens: readonly Inked[], strokes: Drawing): boolean {
  const lines = new Set(pens.map((pen) => lineOf(pen)));
  return strokes.every((stroke) => lines.has(lineOf(stroke)));
}

/**
 * Has a `sheet` of a player's hang in a restroom, with what they drew on it
 * with the pens they have: for good, one to a restroom. What they pay for it is
 * only reserved, until the drawing comes alive. The sheet of a cubon hangs for
 * nothing, wherever that would have cost the least.
 */
export async function pinning(
  { room: key, sheet, strokes, licence }: Extract<Command, { do: 'pin' }>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write } = floor;
  const room = roomAt(key);
  const { isRestroom } = await settingAt(room);
  return (orderer) => {
    const { account, at, epochMs } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { sold, drawings } = altered();
    if (!isRestroom || sold.has(key)) return 'nothing-there';
    if (drawings.has(key)) return 'hung';
    const { hauntedSheets = [], pens = [] } = ledger.pocketOf(account);
    const own = hauntedSheets.find(
      (each) => sheetKey(each) === sheetKey(sheet),
    );
    if (own === undefined) return 'no-sheet';
    if (!isDrawnWith(pensFor(own, pens), strokes)) return 'no-pen';
    const price = pinPriceOf(own, room.n);
    if (price === null) return 'too-high';
    const receipt =
      price === 0
        ? { by: account, paid: 0, at: epochMs }
        : bought(floor, orderer, ['drawing', room.n]);
    if (typeof receipt === 'string') return receipt;
    ledger.keepDrawn(key, strokes);
    write({
      about: 'drawing',
      room: key,
      receipt,
      reserved: receipt.paid,
      licence,
      ...pick(own, 'cubon'),
    });
    // After the drawing: a page hears of each write by itself, and takes a
    // cubon that is on neither for one somebody has taken.
    const others = hauntedSheets.filter((each) => each !== own);
    write({ ...ledger.pocketOf(account), hauntedSheets: others });
    return null;
  };
}
=======
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/features/orders/drawings/model/picking.ts
