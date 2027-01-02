import { keptIn } from '@/kernel/shared/cache';

import type { InRoom, OfNight } from '@/cube/entities/world';
import type { IntoNight, Lasting } from '@/cube/features/creatures';
import type { Floor, WithFloor } from '@/cube/features/decor';
import type { WithBeats } from '@/cube/widgets/jukebox';

import { movedBy } from '../../../roam';
import type { Thrown } from '../../numbers';
import type { Both, Walk } from '../../round';
import { PASSAGE, passageOf, type Shown } from './passages';

export type Which = keyof Both<unknown>;

/** A second of a night, and what beat of its music that is. */
export type OnBeat = IntoNight & WithBeats;

/** A way of theirs at an instant of a night, over the `floor` the big one finds. */
export type Afoot = Thrown &
  OfNight &
  Lasting &
  WithFloor & {
    walk: Walk;
    now: OnBeat;
  };

/** How many beats after them the big one does what it saw them do. */
export const LATE: Both<number> = { body: 2, feet: 0 };

/** How far off a place, in room sides, and on how many sides of it its floor is asked, since that tells only of the ten cells about where it is asked. */
const ASIDE = 0.07;
const ROUND = 8;

/** How much clear floor there is about a place of `floor`, in room sides, told `ASIDE` farther than `clearAt` tells it, and so never less than that. */
export const roomAbout = (floor: Floor, at: InRoom): number =>
  ASIDE +
  Math.min(
    ...Array.from({ length: ROUND }, (_, nth) =>
      floor.clearAt(movedBy(at, ASIDE, (2 * Math.PI * nth) / ROUND)),
    ),
  );

/** How much of that either wants in order to dance, by the big one's floor for both: the feet's own leaves out what hangs over a hop. */
const WANTS: Both<number> = { body: 0.15, feet: 0.08 };

/** Beats left without a passage at either end of a way: a step reaches that far back and ahead, and the next room knows nothing of what was danced in this. */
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
