import { pick } from '@/kernel/shared/lib/collections';

import { type Hung, NOBODYS_ID, thingOf } from '@/cube/shared/backend-protocol';

import type { OpenLedger } from './ledger';

/**
 * Has `hung`, which a creature climbs out of, be nobody's, and its strokes the
 * code's alone; there is nobody left to tell that it woke. Runs inside one
 * transaction.
 */
export function disowns({ ledger, write }: OpenLedger, hung: Hung): void {
  const { room, creature } = hung;
  ledger.dropDrawn(room);
  if (creature !== undefined) ledger.dropWoken(creature);
  const receipt = { ...hung.receipt, by: NOBODYS_ID };
  write({ ...hung, receipt, cubon: undefined });
}

/**
 * Has every thing `account` changed be as it was before: what they drew comes
 * off the walls and their scores off the machines, everybody else's staying.
 * A drawing a creature climbs out of stays, as nobody's, its strokes being the
 * code's. Runs inside one transaction.
 */
export function undoes(open: OpenLedger, account: string): void {
  const { ledger, write } = open;
  for (const entry of ledger.doneBy(account)) {
    if (entry.about === 'drawing') {
      if (entry.creature !== undefined) {
        disowns(open, entry);
        continue;
      }
      ledger.dropDrawn(entry.room);
    }
    if (entry.about === 'mannequin' && entry.beat === null) {
      // Still out, so its stand stays empty; it settles under no receipt.
      write(pick(entry, 'about', 'room', 'beat'));
    } else write({ about: 'undone', thing: thingOf(entry) });
  }
  for (const entry of ledger.scoredBy(account)) {
    const best = entry.best.filter(({ player }) => player !== account);
    write(
      best.length > 0
        ? { ...entry, best }
        : { about: 'undone', thing: thingOf(entry) },
    );
  }
}
