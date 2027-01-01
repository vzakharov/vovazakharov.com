import type { Creature, Stay } from '@/cube/features/creatures';

import { outOfPaper, type PlannedOf, spreadOver } from '../../../scene';
import { type Deed, DEED_TAKES, type Pursuit } from './doings';

/** Seconds between two things it does, and before the first and after the last in a room: what the way there and out again is walked in. */
const WALKS = 24;

/** What it does in one of its stays, by when. */
export type Planned = PlannedOf<Deed>;

/** What it does in a room it has gone to, in this order, over and over: a head first, and then whoever there is, or itself. */
const ABROAD: readonly Pursuit[] = ['wear', 'offer', 'wear', 'count'];

/** What it does before it goes anywhere, and once it is back: the mirror is the first it asks, and its hairs are the last it sees to. */
const SETTING_OUT: readonly Pursuit[] = ['mirror', 'wear'];
const BACK: readonly Pursuit[] = ['mirror', 'count'];

/** As many of `wishes`, beginning at the `first` and over again from there, as `lasts` seconds are long enough for. */
function fitting(
  wishes: readonly Pursuit[],
  first: number,
  lasts: number,
): Pursuit[] {
  const does: Pursuit[] = [];
  let left = lasts - WALKS;
  for (let nth = first; ; nth += 1) {
    const doing = wishes[nth % wishes.length];
    if (doing === undefined || WALKS + DEED_TAKES[doing] > left) return does;
    does.push(doing);
    left -= WALKS + DEED_TAKES[doing];
  }
}

/**
 * Everything it does in a night, stay by stay, but climb out and in. In a room
 * it only crosses it does nothing but mutter.
 */
export function timetableOf(
  stays: readonly Stay[],
  creature: Creature,
): Planned[] {
  let done = 0;
  let abroad = 0;
  return stays.map((stay, nth) => {
    if (!stay.isErrand) return { during: stay, deeds: [] };
    const out = outOfPaper(stay, creature);
    const lasts = out.to - out.from;
    const isOnlyOne = stays.length === 1;
    const wishes =
      nth === 0 ? SETTING_OUT : nth === stays.length - 1 ? BACK : ABROAD;
    const does = isOnlyOne
      ? fitting([...SETTING_OUT, ...ABROAD], 0, lasts)
      : fitting(wishes, wishes === ABROAD ? abroad % ABROAD.length : 0, lasts);
    if (wishes === ABROAD) abroad += does.length;
    const deeds = spreadOver(does, out, (doing) => DEED_TAKES[doing], done);
    done += does.length;
    return { during: stay, deeds };
  });
}
