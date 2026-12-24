import type { Location } from '@/cube/shared/backend-protocol';
import { type InRoom, type Room, roomAt, roomKey } from '@/cube/entities/world';

import {
  type Course,
  distance,
  DOOR_MIDDLE,
  headingTo,
  type Passing,
  roomBefore,
  standing,
  STANDS_BY,
  stepsFrom,
  wayBack,
} from '../../course';
import { restsBy, SAME } from './pack';
import { apartFrom, spotsBy } from './standing-by';
import { along, type Going } from './ways';

/** Room sides short of the wall of its quarry's own room at which an avenger stands, clear of the jambs. */
const OUTSIDE = 0.2;

/** The spot just outside the way in that `into` is, in the frame of the room it is gone through from. */
function spotBefore({ isEast, toward, hasLeaf }: Passing): InRoom {
  const across = toward === 1 ? 1 - OUTSIDE : OUTSIDE;
  const middle = hasLeaf ? DOOR_MIDDLE : 0.5;
  return isEast ? { u: across, v: middle } : { u: middle, v: across };
}

const placed = (at: Location, room: Room, spot: InRoom): Location => ({
  ...at,
  room: roomKey(room),
  ...spot,
});

/**
 * The next way of an avenger whose quarry is in a room of their own, a walk of
 * `steps` away: to just outside the way in it ends by, or, for one inside, the
 * nearest, to stand there looking in, beside whoever stands there already.
 */
export function outsideOf(
  going: Going,
  steps: readonly Passing[],
  quarry: Location,
): Course {
  const { senses, at, sets } = going;
  const stays = standing(at, sets, STANDS_BY.stands, headingTo(at, quarry));
  const spotOf = (into: Passing) =>
    placed(at, roomBefore(into), spotBefore(into));
  const isInside = at.room === quarry.room;
  const ways: Array<{ into: Passing; before: readonly Passing[] }> = isInside
    ? stepsFrom(senses, roomAt(at.room))
        .map((out) => ({ into: wayBack(out), before: [out] }))
        .toSorted(
          (a, b) => distance(at, spotOf(a.into)) - distance(at, spotOf(b.into)),
        )
    : steps.slice(-1).map((into) => ({ into, before: steps.slice(0, -1) }));
  const [way] = ways;
  if (way === undefined) return stays;
  const { into, before } = way;
  const own =
    distance(at, spotOf(into)) < SAME
      ? stays
      : along(going, before, spotBefore(into)).course;
  const rests = restsBy(going, quarry);
  if (rests.length === 0) return own;
  const about = ways.flatMap((other) => spotsBy(going, other.before, quarry));
  return (
    apartFrom(rests, going, quarry, isInside ? [own] : [own, stays], about) ??
    own
  );
}
