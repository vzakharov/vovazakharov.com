import { keptIn } from '@/kernel/shared/cache';

import type { InRoom, OfNight } from '@/cube/entities/world';
import type { IntoNight, Lasting } from '@/cube/features/creatures';
import type { Floor } from '@/cube/features/decor';
import type { WithBeats } from '@/cube/widgets/jukebox';

import { movedBy } from '../../../roam';
import type { Thrown } from '../../numbers';
import type { Both, Walk } from '../../round';
import { PASSAGE, passageOf, type Shown } from './passages';

/** One of the two. */
export type Which = keyof Both<unknown>;

/** A second of a night, and what beat of its music that is. */
export type OnBeat = IntoNight & WithBeats;

/** A way of theirs at an instant of a night, over the `floor` the big one finds. */
export type Afoot = Thrown &
  OfNight &
  Lasting & {
    walk: Walk;
    now: OnBeat;
    floor: Floor;
  };

/** How many beats after them the big one does what it saw them do. */
export const LATE: Both<number> = { body: 2, feet: 0 };

/** How far round a place its floor is asked, a floor telling of no more than some cells about each. */
const ASIDE = 0.07;
const ROUND = 8;

/** How far there is nothing in the way about a place of `floor`, in room sides, up to some more than what that tells of it. */
export const roomAbout = (floor: Floor, at: InRoom): number =>
  ASIDE +
  Math.min(
    ...Array.from({ length: ROUND }, (_, nth) =>
      floor.clearAt(movedBy(at, ASIDE, (2 * Math.PI * nth) / ROUND)),
    ),
  );

/** How far there has to be nothing about either for it to dance: that is told by what is in the way of the big one, so that nothing hangs over a hop. */
const WANTS: Both<number> = { body: 0.15, feet: 0.08 };

/** Beats of a way with no passage in them at either end of it: one is on a step that long, and the next room knows nothing of what was danced in this. */
const CLEAR = 1.5;

/** A passage, and the beat it opens on. */
export type Opened = { passage: Shown; begunOn: number };

/** The beat either begins the `nth` passage of a night on. */
const beginsOn = (which: Which, nth: number): number =>
  PASSAGE * nth + LATE[which];

/** Which passage either is in on a beat of a way: none where there is no room for one, or no time before the way is over. */
export function passagesOf(
  which: Which,
  { walk, now: { beats }, night, floor }: Afoot,
): (beat: number) => Opened | null {
  const isFree = (who: Which, nth: number): boolean => {
    const { from, to, going } = walk.goes[who];
    const begunOn = beginsOn(who, nth);
    return (
      beats.of(begunOn - CLEAR) >= from &&
      beats.of(begunOn + PASSAGE + CLEAR) <= to &&
      Array.from({ length: PASSAGE + 1 }, (_, beat) =>
        roomAbout(floor, going.at(beats.of(begunOn + beat) - from)),
      ).every((clear) => clear >= WANTS[who])
    );
  };
  const known = new Map<number, Opened | null>();
  return (beat) =>
    keptIn(known, Math.floor((beat - LATE[which]) / PASSAGE), (nth) => {
      const passage = passageOf({ night, nth });
      // It has nothing to copy where they danced none.
      const isDanced =
        passage.does !== 'strut' && isFree('feet', nth) && isFree(which, nth);
      return isDanced ? { passage, begunOn: beginsOn(which, nth) } : null;
    });
}
