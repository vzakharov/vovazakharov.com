import { pick } from '@/kernel/shared/lib/collections';

import type { Command, Drawing, Inked } from '@/cube/shared/backend-protocol';
import { roomAt, sheetKey } from '@/cube/entities/world';

import { bought, type Floor, isBy, type Ready, settingAt } from '../../floor';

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
  const { ledger, altered, write, pensFor, pinPriceOf } = floor;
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
