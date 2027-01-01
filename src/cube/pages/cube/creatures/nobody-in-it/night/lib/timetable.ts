import type { Creature, Stay } from '@/cube/features/creatures';

import type { During } from '../../../scene';
import { type Deed, DEED_TAKES, type Pursuit } from './doings';

/** Seconds between two things it does, and before the first and after the last in a room: what the way there and out again is walked in. */
const WALKS = 24;

/** What it does in one of its stays, and by when. */
export type Planned = During & { acts: readonly Deed[] };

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

/** `does` between seconds `from` and `to`, whatever is left of them walked slower, `begun` of its deeds of the night being before them. */
function spread(
  does: readonly Pursuit[],
  from: number,
  to: number,
  begun: number,
): Deed[] {
  const takes = does.reduce((sum, doing) => sum + DEED_TAKES[doing], 0);
  const walks = (to - from - takes) / (does.length + 1);
  let now = from;
  return does.map((doing, nth) => {
    const begins = now + walks;
    now = begins + DEED_TAKES[doing];
    return { does: doing, from: begins, to: now, inNight: begun + nth };
  });
}

/**
 * Everything it does in a night, stay by stay, but climb out and in. In a room
 * it only crosses it does nothing but mutter.
 */
export function timetableOf(
  stays: readonly Stay[],
  { climbTakes }: Creature,
): Planned[] {
  let done = 0;
  let abroad = 0;
  return stays.map((stay, nth) => {
    const { from, to, enters, leaves, isErrand } = stay;
    if (!isErrand) return { during: stay, acts: [] };
    const begins = from + (enters === null ? climbTakes : 0);
    const ends = to - (leaves === null ? climbTakes : 0);
    const isOnlyOne = stays.length === 1;
    const wishes =
      nth === 0 ? SETTING_OUT : nth === stays.length - 1 ? BACK : ABROAD;
    const does = isOnlyOne
      ? fitting([...SETTING_OUT, ...ABROAD], 0, ends - begins)
      : fitting(
          wishes,
          wishes === ABROAD ? abroad % ABROAD.length : 0,
          ends - begins,
        );
    if (wishes === ABROAD) abroad += does.length;
    const acts = spread(does, begins, ends, done);
    done += does.length;
    return { during: stay, acts };
  });
}
