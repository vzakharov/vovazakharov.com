import { NOBODYS_ID } from '@/cube/shared/backend-protocol';
import { isTakenIn } from '@/cube/entities/ledger';
import { restroomIn, roomAt } from '@/cube/entities/world';

import type {
  Brought,
  Tending,
  TendRefusal,
} from '@/cube-backend/shared/tending';
import { disowns } from '@/cube-backend/entities/ledger';
import { type Floor, retold, rolled } from '@/cube-backend/features/orders';

/**
 * Hangs a drawing `brought` from another world in the restroom of key `room`,
 * as its player's own, though nothing was paid for it here; or says why not.
 */
function hangs(
  { ledger, altered, write }: Floor,
  room: string,
  { by, at, licence, strokes }: Brought,
): TendRefusal | null {
  const world = altered();
  if (isTakenIn(world)(room)) return 'taken';
  if (restroomIn(rolled, roomAt(room)) === null) return 'no-restroom';
  // A drawing keeps its moment wherever it hangs, and a creature's may hang elsewhere.
  const moments = [...world.drawings.values()].map(({ pinnedAt }) => pinnedAt);
  if (moments.includes(at)) return 'twice';
  ledger.keepDrawn(room, strokes);
  write({
    about: 'drawing',
    room,
    receipt: { by, paid: 0, at },
    reserved: 0,
    licence,
  });
  return null;
}

/**
 * Does to a drawing at `now` what `tending` says, or says why not: one that was
 * changed since that was signed, or is gone, is left as it is, and the strokes
 * of one a creature climbs out of are the code's to change. Only such a one can
 * be signed anew, and never from one player over to another. How a drawing
 * twitches, bulges and cries, every page works out for itself. Runs inside one
 * transaction.
 */
export function tends(
  floor: Floor,
  tending: Tending,
  now: number,
): TendRefusal | null {
  if ('brought' in tending) return hangs(floor, tending.room, tending.brought);
  const { ledger, write } = floor;
  const { room, seq, ...change } = tending;
  const hung = ledger.pinnedIn(room);
  if (hung?.seq !== seq) return 'changed';
  const { receipt, creature } = hung;
  if ('fate' in change) {
    write({ ...hung, fate: change.fate ?? undefined });
    return null;
  }
  if ('by' in change) {
    const { by } = change;
    if (creature === undefined) return 'unmade';
    if (by === NOBODYS_ID) {
      retold(floor, { account: receipt.by, epochMs: now }, () => {
        disowns(floor, hung);
      });
    } else if (receipt.by === NOBODYS_ID)
      write({ ...hung, receipt: { ...receipt, by } });
    else return 'signed';
    return null;
  }
  if (creature !== undefined) return 'living';
  ledger.redraw(room, change.strokes);
  // Later than its last strokes even within one moment: pages tell them apart by it.
  const redrawn = Math.max(now, (hung.redrawn ?? receipt.at) + 1);
  write({ ...hung, redrawn });
  return null;
}
