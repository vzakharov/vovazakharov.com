import { type Hung, NOBODYS_ID, thingOf } from '@/cube/shared/backend-protocol';

import type { Adopted, Tending } from '@/cube-backend/shared/tending';

import type { OpenLedger } from './ledger';

/**
 * Has a copy of `adopted` hang in the restroom of key `room` in place of `hung`,
 * an earlier copy or nothing, or takes `hung` down where `adopted` is null. Only
 * in a preview, and never in place of what a player pinned there or in a room
 * one bought.
 */
function adopts(
  { ledger, altered, isPreview, write }: Floor,
  room: string,
  hung: Hung | null,
  adopted: Adopted | null,
): boolean {
  if (!isPreview || altered().sold.has(room)) return false;
  if (hung !== null && hung.from === undefined) return false;
  ledger.dropDrawn(room);
  if (adopted === null) {
    if (hung === null) return false;
    write({ about: 'undone', thing: thingOf(hung) });
    return true;
  }
  const { strokes, pinnedAt, from, redrawn } = adopted;
  ledger.keepDrawn(room, strokes);
  write({
    about: 'drawing',
    room,
    receipt: { by: NOBODYS_ID, paid: 0, at: pinnedAt },
    reserved: 0,
    from,
    redrawn,
  });
  return true;
}

/**
 * Does to a drawing at `now` what `tending` says, and answers whether it did:
 * one that was changed since that was signed, or is gone, is left as it is.
 * How a drawing twitches, bulges and cries, every page works out for itself.
 * Runs inside one transaction.
 */
export function tends(
<<<<<<< HEAD:src/cube-backend/entities/ledger/model/tending.ts
  { ledger, write }: OpenLedger,
=======
  floor: Floor,
>>>>>>> origin/main:src/cube-backend/app/live/tending.ts
  { room, seq, ...change }: Tending,
  now: number,
): boolean {
  const { ledger, write } = floor;
  const hung = ledger.pinnedIn(room);
  if ((hung?.seq ?? null) !== seq) return false;
  if ('adopted' in change) return adopts(floor, room, hung, change.adopted);
  if (hung === null) return false;
  if ('strokes' in change) {
    ledger.redraw(room, change.strokes);
    // Later than its last strokes even within one moment: pages tell them apart by it.
    const redrawn = Math.max(now, (hung.redrawn ?? hung.receipt.at) + 1);
    write({ ...hung, redrawn });
    return true;
  }
  write({ ...hung, fate: change.fate ?? undefined });
  return true;
}
