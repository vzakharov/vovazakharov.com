import type { Altered } from '@/cube/entities/ledger';
import { roomKey, type Takeable } from '@/cube/entities/world';
import type { WorldLink } from '@/cube/features/link';

/** What tells one thing lying in a room from another there. */
export const thingKey = ({ as, room }: Takeable): string =>
  `${as}/${roomKey(room)}`;

/** `world` with all of `taken` gone from it, and the find or the pen from each of the rooms `emptied` of one. */
function without(
  world: Altered,
  taken: readonly Takeable[],
  emptied: Record<'finds' | 'pens', readonly string[]>,
): Altered {
  const finds = new Set([...world.taken, ...emptied.finds]);
  const pens = new Set([...world.pens, ...emptied.pens]);
  const sheets = new Map(world.sheets);
  for (const thing of taken) {
    const key = roomKey(thing.room);
    if (thing.as === 'pen') pens.add(key);
    else if (thing.as !== 'haunted-sheet') finds.add(key);
    // One somebody has picked up there since stays the one that is gone.
    else if (thing.beat > (sheets.get(key) ?? -Infinity)) {
      sheets.set(key, thing.beat);
    }
  }
  return { ...world, taken: finds, pens, sheets };
}

/**
 * The world of `link` as its player sees it: what is theirs is gone from where
 * it lay, though the world says so of no gift, and of nothing at once. `took`
 * has a thing be theirs from now on.
 */
export function ownWorld(link: WorldLink) {
  const taken: Takeable[] = [];
  let last: { of: Altered; own: string; seen: Altered } | null = null;
  return {
    took: (thing: Takeable): void => {
      taken.push(thing);
    },
    /** The same object for as long as nothing in it has changed. */
    altered: (): Altered => {
      const world = link.altered();
      const { matchboxes = [], pens = [] } = link.purse() ?? {};
      const emptied = {
        finds: matchboxes.map(({ room }) => room),
        pens: pens.map(({ room }) => room),
      };
      if (matchboxes.length + pens.length + taken.length === 0) return world;
      const own = JSON.stringify([emptied, taken.length]);
      if (last?.of !== world || last.own !== own) {
        last = { of: world, own, seen: without(world, taken, emptied) };
      }
      return last.seen;
    },
  };
}
