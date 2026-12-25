import { pick } from '@/kernel/shared/lib/collections';

import type { Command } from '@/cube/shared/backend-protocol';
import {
  pinPriceOf,
  type Room,
  roomAt,
  roomKey,
  sheetPriceOf,
} from '@/cube/entities/world';
import { sheetIn } from '@/cube/features/happenings';

import {
  bought,
  type Floor,
  isBy,
  type Ready,
  settingAt,
  WIRE_S,
} from './floor';

/** Has the sheet of paper loose in `room` be in the hand of whoever holds none. */
export async function picking(room: Room, floor: Floor): Promise<Ready> {
  const { ledger, altered, write } = floor;
  const setting = await settingAt(room);
  return (orderer) => {
    const { account, at, epochMs } = orderer;
    if (!isBy(at, room)) return 'too-far';
    if (ledger.pocketOf(account).sheet !== undefined) return 'has-sheet';
    const { sheets } = altered();
    const now = epochMs / 1000;
    const loose =
      sheetIn(setting, room.n, now, sheets) ??
      sheetIn(setting, room.n, now - WIRE_S, sheets);
    if (loose === null) return 'nothing-there';
    const receipt = bought(floor, orderer, sheetPriceOf(room.n));
    if (typeof receipt === 'string') return receipt;
    const sheet = { room: roomKey(room), ...pick(loose, 'beat') };
    write({ ...ledger.pocketOf(account), sheet });
    write({ about: 'sheet', ...sheet, receipt });
    return null;
  };
}

/**
 * Has the sheet a player holds hang in a restroom, with what they drew on it:
 * for good, one to a restroom. What they pay for it is only reserved, until
 * the drawing comes alive.
 */
export async function pinning(
  { room: key, strokes }: Extract<Command, { do: 'pin' }>,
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
    if (ledger.pocketOf(account).sheet === undefined) return 'no-sheet';
    const receipt = bought(floor, orderer, pinPriceOf(room.n));
    if (typeof receipt === 'string') return receipt;
    write({ ...ledger.pocketOf(account), sheet: undefined });
    ledger.keepDrawn(key, strokes);
    write({ about: 'drawing', room: key, receipt, reserved: receipt.paid });
    return null;
  };
}
