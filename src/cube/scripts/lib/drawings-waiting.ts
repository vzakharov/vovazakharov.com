import type { Entry, Hung } from '@/cube/shared/backend-protocol';
import { isPinnedThere } from '@/cube/entities/ledger';
import type { Creature } from '@/cube/features/happenings';

/**
 * What a run that makes creatures has to see to in `world`, whose ledger
 * `entries` are: the drawings that wait for a creature, the oldest first, one
 * hidden or copied from another world waiting for none; and the `creatures` made
 * there whose own drawing hangs no more.
 */
export function waitingIn(
  world: string,
  entries: readonly Entry[],
  creatures: readonly Creature[],
): { waiting: Hung[]; bereft: Creature[] } {
  const hung = entries.filter(
    (entry): entry is Hung =>
      entry.about === 'drawing' && entry.from === undefined,
  );
  const made = creatures.filter((creature) => creature.hangsIn === world);
  return {
    waiting: hung
      .filter(
        (drawing) =>
          drawing.fate === undefined &&
          !made.some((creature) => isPinnedThere(creature, drawing)),
      )
      .toSorted((a, b) => a.receipt.at - b.receipt.at),
    bereft: made.filter(
      (creature) => !hung.some((drawing) => isPinnedThere(creature, drawing)),
    ),
  };
}
