import type { Tending } from '@/cube-backend/shared/tending';

import type { OpenLedger } from './ledger';

/**
 * Does to a drawing at `now` what `tending` says, and answers whether it did:
 * one that was changed since that was signed, or is gone, is left as it is. A
 * hidden one will never come alive, so what its player paid for that is spent.
 * Runs inside one transaction.
 */
export function tends(
  { ledger, write }: OpenLedger,
  { room, seq, ...change }: Tending,
  now: number,
): boolean {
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
  write({
    ...hung,
    fate: fate ?? undefined,
    reserved: fate === 'hidden' ? 0 : hung.reserved,
  });
  return true;
}
