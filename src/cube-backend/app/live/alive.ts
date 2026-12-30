import {
  type Drawing,
  type Hung,
  NOBODYS_ID,
  thingOf,
} from '@/cube/shared/backend-protocol';
import { type Altered, isPinnedThere } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';
import { asDrawing, homeOf, madeOf } from '@/cube/features/happenings';

import { type Floor, rolled } from './floor';

/** Whether the restroom of a key is somebody's by now, or has a drawing. */
export const isTakenIn =
  ({ sold, drawings }: Altered) =>
  (key: string): boolean =>
    sold.has(key) || drawings.has(key);

/**
 * Has the drawing of every creature hang, each in one restroom. One its player
 * pinned in this world stays where it is, with nothing `reserved` for it any
 * more: they have what they paid for. Any other hangs at the creature's own
 * home, as nobody's. A drawing whose creature is no more is its player's again,
 * and nobody's comes down. Runs inside one transaction, as the world wakes,
 * since a creature comes and goes with the code it wakes with.
 */
export function comesAlive({ ledger, altered, write, creatures }: Floor): void {
  const hung = ledger
    .all()
    .filter((entry): entry is Hung => entry.about === 'drawing');
  const names = new Set(creatures.map(({ name }) => name));
  for (const { creature, ...entry } of hung) {
    if (creature === undefined || names.has(creature)) continue;
    write(
      entry.receipt.by === NOBODYS_ID
        ? { about: 'undone', thing: thingOf(entry) }
        : entry,
    );
  }
  for (const creature of creatures) {
    const { name, pinnedAt } = creature;
    if (hung.some((entry) => entry.creature === name)) continue;
    const own = hung.find((entry) => isPinnedThere(creature, entry));
    if (own !== undefined) {
      write({ ...own, reserved: 0, creature: name });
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

/** What is drawn in the restroom of key `room` for anybody to see, a creature's drawing as the code has it; null where nothing is. */
export function drawnThere(
  { ledger, creatures }: Floor,
  room: string,
): Drawing | null {
  const creature = madeOf(ledger.pinnedIn(room) ?? undefined, creatures);
  return creature === null ? ledger.drawnIn(room) : asDrawing(creature.lines);
}
