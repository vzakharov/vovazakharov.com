import { pick } from '@/kernel/shared/lib/collections';

import { NOBODYS_ID, thingOf } from '@/cube/shared/backend-protocol';

import type { OpenLedger } from './ledger';

/**
<<<<<<< HEAD:src/cube-backend/entities/ledger/model/undoing.ts
 * Has every thing `account` changed be as it was before: what they drew comes
 * off the walls and their scores off the machines, everybody else's staying.
 * Runs inside one transaction.
=======
 * Has nothing be left of `account` at `now`: every thing they changed is as it
 * was before, what they drew comes off the walls and their scores off the
 * machines, everybody else's staying, and the beings they set alight go home.
 * A drawing a creature climbs out of stays, as nobody's, and of the strokes
 * only those it is shown with. Runs inside one transaction.
>>>>>>> origin/main:src/cube-backend/app/live/forgetting.ts
 */
export function undoes({ ledger, write }: OpenLedger, account: string): void {
  for (const entry of ledger.doneBy(account)) {
    if (entry.about === 'drawing') {
      if (entry.reserved === 0) {
        ledger.keepShown(entry.room);
        write({ ...entry, receipt: { ...entry.receipt, by: NOBODYS_ID } });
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
