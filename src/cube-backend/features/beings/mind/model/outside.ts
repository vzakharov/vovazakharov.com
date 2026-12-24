import type { Location } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
} from '@/cube/entities/world';

import {
  type Course,
  distance,
  DOOR_MIDDLE,
  headingTo,
  outward,
  type Passing,
  roomBefore,
  standing,
  STANDS_BY,
  wayBack,
  wayToMet,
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

/** A way in to rooms, and the walk to the spot `before` it. */
type Entrance = { into: Passing; before: readonly Passing[] };

/** The entrance to the rooms `own` that a walk of `steps` comes in by, if it does. */
function entranceOn(
  steps: readonly Passing[],
  own: ReadonlySet<string>,
): Entrance[] {
  const at = steps.findIndex((step) => own.has(roomKey(roomBeyond(step))));
  const into = steps[at];
  return into === undefined ? [] : [{ into, before: steps.slice(0, at) }];
}

/** The entrances to the rooms `own` as one inside leaves them, the nearest first. */
function entrancesFrom(
  { senses, at }: Going,
  own: ReadonlySet<string>,
): Entrance[] {
  const found: Entrance[] = [];
  let far = 0;
  for (const ring of outward(senses, roomAt(at.room), [])) {
    for (const met of ring) {
      const before = wayToMet(met);
      const past = before.findIndex(
        (step) => !own.has(roomKey(roomBeyond(step))),
      );
      const out = before.at(-1);
      if (out !== undefined && past === before.length - 1) {
        found.push({ into: wayBack(out), before });
      }
    }
    far += 1;
    if (far > own.size) break;
  }
  return found;
}

/**
 * The next way of an avenger whose quarry is in one of the rooms `own`, a walk
 * of `steps` away: to just outside the way in it comes to, or, for one inside,
 * the nearest, to stand there looking in, beside whoever stands there already.
 */
export function outsideOf(
  going: Going,
  steps: readonly Passing[],
  quarry: Location,
  own: ReadonlySet<string>,
): Course {
  const { at, sets } = going;
  const stays = standing(at, sets, STANDS_BY.stands, headingTo(at, quarry));
  const spotOf = (into: Passing) =>
    placed(at, roomBefore(into), spotBefore(into));
  const isInside = own.has(at.room);
  const ways = isInside
    ? entrancesFrom(going, own).toSorted(
        (a, b) =>
          a.before.length - b.before.length ||
          distance(at, spotOf(a.into)) - distance(at, spotOf(b.into)),
      )
    : entranceOn(steps, own);
  const [way] = ways;
  if (way === undefined) return stays;
  const { into, before } = way;
  const goes =
    distance(at, spotOf(into)) < SAME
      ? stays
      : along(going, before, spotBefore(into)).course;
  const rests = restsBy(going, spotOf(into));
  if (rests.length === 0) return goes;
  const about = ways.flatMap((other) => spotsBy(going, other.before, quarry));
  return (
    apartFrom(rests, going, quarry, isInside ? [goes] : [goes, stays], about) ??
    goes
  );
}
