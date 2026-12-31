import { pick } from '@/kernel/shared/lib/collections';

import { NOBODYS_ID, thingOf } from '@/cube/shared/backend-protocol';

import type { OpenLedger } from './ledger';

/**
 * Has every thing `account` changed be as it was before: what they drew comes
 * off the walls and their scores off the machines, everybody else's staying.
 * A drawing a creature climbs out of stays, as nobody's, its strokes being the
 * code's. Runs inside one transaction.
 */
export function undoes({ ledger, write }: OpenLedger, account: string): void {
  for (const entry of ledger.doneBy(account)) {
    if (entry.about === 'drawing') {
      ledger.dropDrawn(entry.room);
      if (entry.creature !== undefined) {
        const receipt = { ...entry.receipt, by: NOBODYS_ID };
        write({ ...entry, receipt, cubon: undefined });
        continue;
      }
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
