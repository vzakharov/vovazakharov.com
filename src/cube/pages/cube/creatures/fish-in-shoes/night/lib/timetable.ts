import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Creature, Stay } from '@/cube/features/creatures';

import { outOfPaper, type PlannedOf, spreadOver } from '../../../scene';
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
    /** What it does `inOrder`, of whatever it did not do last. */
    does: roll.over(roll.key({ inOrder: roll.int }), roll.uniform(0, 1)),
  }),
);

const rollsFor = (night: number) =>
  rollWith(Rolls, (path) =>
    pathHash('0')(`cube/creatures/fish-in-shoes/${path}`),
  ).at({ night });
type Rolled = ReturnType<typeof rollsFor>;

/** Whether it floods the room of a stay: any it is in for long enough, but that its sheet hangs in. */
const isFlooded = ({ from, to, enters, leaves, isErrand }: Stay): boolean =>
  isErrand &&
  enters !== null &&
  leaves !== null &&
  to - from >= FLOOD_LEAST + 2 * WALKS;

/** What it does in `lasts` seconds of a room it does not flood, the first of it the night's `inOrder`th. */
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
 * what it stops for on its way through a room: in those it floods it has its
 * shoes off, and in any other it does what there is to do without water.
 */
export function timetableOf(
  creature: Creature,
  night: number,
  stays: readonly Stay[],
): Planned[] {
  const rolled = rollsFor(night);
  let inOrder = 0;
  return stays.map((stay): Planned => {
    if (!stay.isErrand) return { during: stay, deeds: [] };
    const out = outOfPaper(stay, creature);
    const lasts = out.to - out.from;
    if (isFlooded(stay)) {
      const deed = { from: out.from + WALKS, to: out.to - WALKS, inOrder };
      inOrder += 1;
      return { during: stay, deeds: [{ does: 'flood', ...deed }] };
    }
    const does = dryDeeds(lasts, inOrder, rolled);
    const deeds = spreadOver(does, out, (doing) => DOING_TAKES[doing], inOrder);
    inOrder += does.length;
    return { during: stay, deeds };
  });
}
