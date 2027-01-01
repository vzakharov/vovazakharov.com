import type { Tending } from '@/cube-backend/shared/tending';
import type { Floor } from '@/cube-backend/features/orders';

/**
 * Does to a drawing at `now` what `tending` says, and answers whether it did:
 * one that was changed since that was signed, or is gone, is left as it is, and
 * the strokes of one a creature climbs out of are the code's to change. How a
 * drawing twitches, bulges and cries, every page works out for itself. Runs
 * inside one transaction.
 */
export function tends(
  { ledger, write }: Floor,
  { room, seq, ...change }: Tending,
  now: number,
): boolean {
  const hung = ledger.pinnedIn(room);
  if (hung?.seq !== seq) return false;
  if ('fate' in change) {
    write({ ...hung, fate: change.fate ?? undefined });
    return true;
  }
  if (hung.creature !== undefined) return false;
  ledger.redraw(room, change.strokes);
  // Later than its last strokes even within one moment: pages tell them apart by it.
  const redrawn = Math.max(now, (hung.redrawn ?? hung.receipt.at) + 1);
  write({ ...hung, redrawn });
  return true;
}
