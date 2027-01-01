import type { Location } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  type Passing,
  type Room,
  roomAt,
  roomBefore,
  roomKey,
} from '@/cube/entities/world';

import {
  type Course,
  distance,
  DOOR_MIDDLE,
  type Entrance,
  headingTo,
  type Met,
  outward,
  standing,
  STANDS_BY,
  wayBack,
  wayToMet,
} from '../../course';
import { restsBy, SAME } from './pack';
import { entryOn } from './refuge';
import { apartFrom, spotsBy } from './standing-by';
import { along, type Going } from './ways';

/** Room sides short of the wall of its quarry's own room at which a revenant stands, clear of the jambs. */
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

/** The walk to the spot `before` a way in. */
type Approach = Entrance & { before: readonly Passing[] };

/** The approach to a room of the quarry's own that a walk of `steps` comes to, if it does. */
function approachOn(going: Going, steps: readonly Passing[]): Approach[] {
  const at = entryOn(going, steps);
  const into = steps[at];
  return into === undefined ? [] : [{ into, before: steps.slice(0, at) }];
}

/** The approaches to the quarry's own rooms as one inside leaves them, the nearest first. */
function approachesFrom({ senses, at, isOwn }: Going): Approach[] {
  const found: Approach[] = [];
  const isOut = ({ room }: Met): boolean => !isOwn(roomKey(room));
  for (const ring of outward(senses, roomAt(at.room))) {
    for (const met of ring) {
      const { came } = met;
      if (came === null || !isOut(met) || isOut(came.from)) continue;
      found.push({ into: wayBack(came.by), before: wayToMet(met) });
    }
    if (ring.every((met) => isOut(met))) break;
  }
  return found;
}

/**
 * The next way of a revenant whose walk of `steps` to `quarry` comes to a room
 * of their own: to just outside the way in, or, for one inside, the nearest,
 * to stand there turned to them, beside whoever stands there already.
 */
export function outsideOf(
  going: Going,
  steps: readonly Passing[],
  quarry: Location,
): Course {
  const { at, sets } = going;
  const stays = standing(at, sets, STANDS_BY.stands, headingTo(at, quarry));
  const spotOf = (into: Passing) =>
    placed(at, roomBefore(into), spotBefore(into));
  const isInside = going.isOwn(at.room);
  const ways = isInside
    ? approachesFrom(going).toSorted(
        (a, b) =>
          a.before.length - b.before.length ||
          distance(at, spotOf(a.into)) - distance(at, spotOf(b.into)),
      )
    : approachOn(going, steps);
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
