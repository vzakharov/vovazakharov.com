import type { Tending } from '@/cube-backend/shared/tending';

import { credited, type Floor } from './floor';

/**
 * Does to a drawing at `now` what `tending` says, and answers whether it did:
 * one that was changed since that was signed, or is gone, is left as it is.
 * What it says is only which strokes hang, and whether anything may come out of
 * them: how they twitch, bulge and cry is every page's own to work out. A hidden
 * one will never come alive, so its player gets back what is reserved for that,
 * and keeps it should the drawing be shown again. Runs inside one transaction.
 */
export function tends(
  floor: Floor,
  { room, seq, ...change }: Tending,
  now: number,
): boolean {
  const { ledger, write } = floor;
  const hung = ledger.pinnedIn(room);
  if (hung?.seq !== seq) return false;
  if ('strokes' in change) {
    ledger.redraw(room, change.strokes);
    // Later than its last strokes even within one moment: pages tell them apart by it.
    const redrawn = Math.max(now, (hung.redrawn ?? hung.receipt.at) + 1);
    write({ ...hung, redrawn });
    return true;
  }
  const { fate } = change;
  const { receipt, reserved } = hung;
  const isOff = fate === 'hidden';
  if (isOff && reserved > 0) credited(floor, receipt.by, reserved);
  write({
    ...hung,
    fate: fate ?? undefined,
    reserved: isOff ? 0 : reserved,
  });
  return true;
}
