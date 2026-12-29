import type { Entry } from '@/cube/shared/backend-protocol';
import type { Creature } from '@/cube/features/happenings';

/** A drawing on a restroom's wall, as its ledger entry has it. */
type Hung = Extract<Entry, { about: 'drawing' }>;

/**
 * What a night has to see to in `world`, whose ledger `entries` are: the
 * drawings that wait for a creature, the oldest first, one hidden waiting for
 * none; and the `creatures` made there whose own drawing hangs no more.
 */
export function waitingIn(
  world: string,
  entries: readonly Entry[],
  creatures: readonly Creature[],
): { waiting: Hung[]; bereft: Creature[] } {
  const hung = entries.filter((entry) => entry.about === 'drawing');
  const made = creatures.filter((creature) => creature.hangsIn === world);
  const isOf = (creature: Creature, { room, receipt }: Hung): boolean =>
    creature.restroom === room && creature.pinnedAt === receipt.at;
  return {
    waiting: hung
      .filter(
        (drawing) =>
          drawing.fate === undefined &&
          !made.some((creature) => isOf(creature, drawing)),
      )
      .toSorted((a, b) => a.receipt.at - b.receipt.at),
    bereft: made.filter(
      (creature) => !hung.some((drawing) => isOf(creature, drawing)),
    ),
  };
}
