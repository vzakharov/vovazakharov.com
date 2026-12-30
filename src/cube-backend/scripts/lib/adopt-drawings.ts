import { z } from 'zod';

import {
  type Hung,
  HUNG_DRAWING,
  ROOM_KEY,
} from '@/cube/shared/backend-protocol';
import { isPinnedThere } from '@/cube/entities/ledger';
<<<<<<< HEAD
import type { Creature, OfCreature } from '@/cube/features/happenings';
=======
import type { Creature } from '@/cube/features/creatures';
>>>>>>> origin/main

const SOLD = z.object({ room: ROOM_KEY });

/** What takes up the restrooms of a world: the drawings that hang there, and the rooms sold, by key. */
export type Walls = { hung: readonly Hung[]; sold: ReadonlySet<string> };

/** The walls of the world whose ledger is `told`, which another branch's server may keep with entries of kinds unknown here. */
export function wallsOf(told: unknown): Walls {
  const entries = z.array(z.looseObject({ about: z.string() })).parse(told);
  const about = (kind: string) => entries.filter((each) => each.about === kind);
  return {
    hung: about('drawing').map((each) => HUNG_DRAWING.parse(each)),
    sold: new Set(about('room').map((each) => SOLD.parse(each).room)),
  };
}

/** A copy to hang of `original`, out of which `creature` climbs, in place of the entry of `seq`, null for none. */
type Copying = OfCreature & {
  original: Hung;
  seq: number | null;
};

/** What there is to do for a world to hang the drawings of its creatures. */
type Adopting = {
  copying: Copying[];
  /** The copies there whose creature is there no more. */
  dropping: Hung[];
  /** The creatures that go without, and why. */
  missing: Array<{ creature: Creature; why: string }>;
};

/**
 * How the world `target` comes to hang a copy of the drawing of each of
 * `creatures` made in another one, by the walls of every world they are from
 * and its own; and to hang no other copy. Of two that share a restroom the
 * earlier made has it.
 */
export function adoptingIn(
  target: string,
  creatures: readonly Creature[],
  wallsIn: (world: string) => Walls,
): Adopting {
  const { hung, sold } = wallsIn(target);
  const adopting: Adopting = { copying: [], dropping: [], missing: [] };
  const taken = new Set<string>();
  for (const creature of creatures) {
    const { restroom, hangsIn } = creature;
    if (hangsIn === target) continue;
    const lacks = (why: string) => {
      adopting.missing.push({ creature, why });
    };
    const original = wallsIn(hangsIn).hung.find((each) =>
      isPinnedThere(creature, each),
    );
    const there = hung.find(({ room }) => room === restroom);
    const isCopied =
      original !== undefined &&
      there?.from === hangsIn &&
      isPinnedThere(creature, there) &&
      there.redrawn === original.redrawn;
    if (original === undefined) lacks('its drawing hangs no more');
    else if (taken.has(restroom)) lacks('another creature has its restroom');
    else if (sold.has(restroom)) lacks('its restroom is sold here');
    else if (there !== undefined && there.from === undefined)
      lacks('another drawing hangs in its restroom here');
    else if (original.fate === 'hidden' && !isCopied)
      lacks('its drawing is hidden');
    else {
      taken.add(restroom);
      if (!isCopied)
        adopting.copying.push({ creature, original, seq: there?.seq ?? null });
    }
  }
  adopting.dropping = hung.filter(
    ({ from, room }) => from !== undefined && !taken.has(room),
  );
  return adopting;
}
