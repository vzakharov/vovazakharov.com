import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Creature, Stay } from '@/cube/features/creatures';

import type { PlannedOf } from '../../../scene';
import { type Deed, DOING_TAKES, FLOOD_LEAST } from './doings';

/** Seconds between two things it does, and before the first and after the last in a room: what the way there and out again is walked in. */
const WALKS = 19;

/** What it does in one of its stays, by when. */
export type Planned = PlannedOf<Deed>;

const DRY_DEEDS = ['dip', 'spill', 'flop', 'sip'] as const;
type DryDeed = (typeof DRY_DEEDS)[number];

const Rolls = roll.over(
  roll.key({ night: roll.int }),
  roll.struct({
    /** Whether the air of the room it stays in for the `nth` time will do. */
    suits: roll.over(roll.key({ nth: roll.int }), roll.uniform(0, 1)),
    /** What it does `inOrder`, of whatever it did not do last. */
    does: roll.over(roll.key({ inOrder: roll.int }), roll.uniform(0, 1)),
  }),
);

const rollsFor = (night: number) =>
  rollWith(Rolls, (path) =>
    pathHash('0')(`cube/creatures/fish-in-shoes/${path}`),
  ).at({ night });
type Rolled = ReturnType<typeof rollsFor>;

/** How often a room will do. */
const SUITS = 0.6;

/** The stays it floods the room of: those that will do, and the last that might have where none does. Never that its sheet hangs in. */
function floodedIn(stays: readonly Stay[], rolled: Rolled): Set<Stay> {
  const long = stays.filter(
    ({ from, to, enters, leaves, isErrand }) =>
      isErrand &&
      enters !== null &&
      leaves !== null &&
      to - from >= FLOOD_LEAST + 2 * WALKS,
  );
  const suit = long.filter((_, nth) => rolled.suits.at({ nth }) < SUITS);
  return new Set(suit.length > 0 ? suit : long.slice(-1));
}

/** What it does in `lasts` seconds of a room that will not do, the first of it the night's `inOrder`th. */
function dryDeeds(lasts: number, inOrder: number, rolled: Rolled): DryDeed[] {
  const does: DryDeed[] = [];
  let left = lasts - WALKS;
  for (;;) {
    const spare = left;
    const [last, before] = [does.at(-1), does.at(-2)];
    const others = DRY_DEEDS.filter(
      (doing) =>
        doing !== last &&
        doing !== before &&
        DOING_TAKES[doing] + WALKS <= spare,
    );
    const share = rolled.does.at({ inOrder: inOrder + does.length });
    const next = others[Math.floor(share * others.length)];
    if (next === undefined) return does;
    does.push(next);
    left -= DOING_TAKES[next] + WALKS;
  }
}

/**
 * Everything the fish does on `night`, stay by stay, but climb out and in and
 * what it stops for on its way through a room: in those that will not do it does
 * what there is to do without water, and in those that will it has its shoes off.
 */
export function timetableOf(
  night: number,
  stays: readonly Stay[],
  { climbTakes }: Creature,
): Planned[] {
  const rolled = rollsFor(night);
  const flooded = floodedIn(stays, rolled);
  let inOrder = 0;
  return stays.map((stay): Planned => {
    const { from, to, enters, leaves, isErrand } = stay;
    if (!isErrand) return { during: stay, deeds: [] };
    const begins = from + (enters === null ? climbTakes : 0);
    const ends = to - (leaves === null ? climbTakes : 0);
    const lasts = ends - begins;
    if (flooded.has(stay)) {
      const deed = { from: begins + WALKS, to: ends - WALKS, inOrder };
      inOrder += 1;
      return { during: stay, deeds: [{ does: 'flood', ...deed }] };
    }
    const does = dryDeeds(lasts, inOrder, rolled);
    const taken = does.reduce((sum, doing) => sum + DOING_TAKES[doing], 0);
    const walks = (lasts - taken) / (does.length + 1);
    let now = begins;
    const deeds = does.map((doing): Deed => {
      const starts = now + walks;
      now = starts + DOING_TAKES[doing];
      inOrder += 1;
      return { does: doing, from: starts, to: now, inOrder: inOrder - 1 };
    });
    return { during: stay, deeds };
  });
}
