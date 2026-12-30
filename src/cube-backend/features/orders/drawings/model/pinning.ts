import type {
  CarriedPen,
  Command,
  Drawing,
  Inked,
} from '@/cube/shared/backend-protocol';
import { roomAt, sheetKey } from '@/cube/entities/world';

import { bought, type Floor, isBy, type Ready, settingAt } from '../../floor';

/** What tells one pen's line from another's. */
const lineOf = ({ kind, ink }: Inked): string => `${kind}/${String(ink)}`;

/** Whether all of `strokes` can have been drawn with `pens`. */
function isDrawnWith(pens: readonly CarriedPen[], strokes: Drawing): boolean {
  const lines = new Set(pens.map((pen) => lineOf(pen)));
  return strokes.every((stroke) => lines.has(lineOf(stroke)));
}

/**
 * Has a `sheet` of a player's hang in a restroom, with what they drew on it
 * with the pens they have: for good, one to a restroom. What they pay for it is
 * only reserved, until the drawing comes alive.
 */
export async function pinning(
  { room: key, sheet, strokes, licence }: Extract<Command, { do: 'pin' }>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write } = floor;
  const room = roomAt(key);
  const { isRestroom } = await settingAt(room);
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { sold, drawings } = altered();
    if (!isRestroom || sold.has(key)) return 'nothing-there';
    if (drawings.has(key)) return 'hung';
    const { hauntedSheets = [], pens = [] } = ledger.pocketOf(account);
    const others = hauntedSheets.filter(
      (own) => sheetKey(own) !== sheetKey(sheet),
    );
    if (others.length === hauntedSheets.length) return 'no-sheet';
    if (!isDrawnWith(pens, strokes)) return 'no-pen';
    const receipt = bought(floor, orderer, ['drawing', room.n]);
    if (typeof receipt === 'string') return receipt;
    write({ ...ledger.pocketOf(account), hauntedSheets: others });
    ledger.keepDrawn(key, strokes);
    const reserved = receipt.paid;
    write({ about: 'drawing', room: key, receipt, reserved, licence });
    return null;
  };
}
