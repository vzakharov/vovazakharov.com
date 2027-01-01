import { memo } from '@/dice/shared/lib/memo';

import { restroomWhere, type WorldAt } from '@/cube/entities/ledger';
import {
  nightAt,
  restroomPace,
  roomAt,
  showingAt,
  wakingAt,
} from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';
import type { Told } from '@/cube/features/link';
import { plantedSetting } from '@/cube/features/player';

/** A creature, by its name, that there is something to see of: its drawing stirs, or it is out. */
export type Due = { says: 'stirring' | 'out'; creature: string };

const dues = memo<Due>(8);

/** How things stand with `creature` at an instant; null while there is nothing to see of it. */
function dueOf(creature: string, { world, epochMs }: WorldAt): Due | null {
  // One made since this page was built climbs out of nothing here.
  if (!CREATURES.some(({ name }) => name === creature)) return null;
  const restroom = restroomWhere(world, creature);
  if (restroom === null) return null;
  const room = roomAt(restroom);
  const pace = restroomPace(room, plantedSetting(room).grain);
  if (epochMs < showingAt(pace, { epochMs }).stirsAt) return null;
  const isOut = wakingAt(nightAt(pace, { epochMs }), epochMs) === 'out';
  const says = isOut ? 'out' : 'stirring';
  return dues(`${says} ${creature}`, () => ({ says, creature }));
}

/** The first of those `woken` that there is something to see of at an instant, the same object for as long as it says the same; null for none. */
export function wakingDue(woken: Told['woken'], at: WorldAt): Due | null {
  for (const creature of woken) {
    const due = dueOf(creature, at);
    if (due !== null) return due;
  }
  return null;
}
