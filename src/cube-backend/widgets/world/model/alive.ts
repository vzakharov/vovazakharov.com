import {
  type Drawing,
  type Hung,
  NOBODYS_ID,
  thingOf,
} from '@/cube/shared/backend-protocol';
import {
  isPinnedThere,
  isTakenIn,
  type WithAltered,
} from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';
import {
  asDrawing,
  type Creature,
  homeOf,
  madeOf,
} from '@/cube/features/creatures';

import type { OpenLedger, ServerLedger } from '@/cube-backend/entities/ledger';
import { rolled } from '@/cube-backend/features/orders';

/**
 * Has the drawing of every one of `creatures` hang, each in one restroom: where
 * its player pinned it in this world, with nothing `reserved` for it from then
 * on, or else at the creature's own home, as nobody's. A drawing whose creature
<<<<<<< HEAD
 * is no more is its player's again, and nobody's comes down. The player of one
 * that comes alive at `now` is to be told. Runs inside one transaction, as the
=======
 * is no more is its player's again, and comes down where their strokes are not
 * kept in this world, as nobody's never are. Runs inside one transaction, as the
>>>>>>> origin/main
 * world wakes: creatures come and go with its code.
 */
export function comesAlive(
  { ledger, altered, write }: OpenLedger & WithAltered,
  creatures: readonly Creature[],
  now: number,
): void {
  const hung = ledger
    .all()
    .filter((entry): entry is Hung => entry.about === 'drawing');
  const names = new Set(creatures.map(({ name }) => name));
  for (const { creature, ...entry } of hung) {
    if (creature === undefined || names.has(creature)) continue;
    ledger.dropWoken(creature);
    write(
      ledger.hasDrawn(entry.room)
        ? entry
        : { about: 'undone', thing: thingOf(entry) },
    );
  }
  for (const creature of creatures) {
    const { name, pinnedAt } = creature;
    if (hung.some((entry) => entry.creature === name)) continue;
    const own = hung.find((entry) => isPinnedThere(creature, entry));
    if (own !== undefined) {
      write({ ...own, reserved: 0, creature: name });
      ledger.keepWoken(name, own.receipt.by, now);
      continue;
    }
    write({
      about: 'drawing',
      room: roomKey(homeOf(rolled, creature, isTakenIn(altered()))),
      receipt: { by: NOBODYS_ID, paid: 0, at: pinnedAt },
      reserved: 0,
      creature: name,
    });
  }
}

/** What is drawn in the restroom of key `room` for anybody to see, that of one of `creatures` as the code has it; null where nothing is. */
export function drawnThere(
  ledger: ServerLedger,
  creatures: readonly Creature[],
  room: string,
): Drawing | null {
  const creature = madeOf(ledger.pinnedIn(room) ?? undefined, creatures);
  return creature === null ? ledger.drawnIn(room) : asDrawing(creature.lines);
}
