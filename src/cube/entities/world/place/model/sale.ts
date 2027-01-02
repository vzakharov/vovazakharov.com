import type { WithSold } from '@/cube/shared/backend-protocol';

import {
  type Facet,
  type InRoomOf,
  type Quad,
  type Room,
  roomKey,
  stepped,
  STEPS,
} from '../../room';
import type { Placed } from '../../setting';
import { furnishedRooms, type View } from '../../sight';
import {
  boughtFirst,
  type Doored,
  type HoleOf,
  isLost,
  opens,
  STRAIGHT,
  throughCorners,
  type TurnOf,
  turnsIn,
} from '../../wall';
import { isLanding } from './landing';
import {
  boardFacets,
  boardPost,
  type BoardShape,
  mountInside,
  type Side,
  sidesOf,
  type SignMount,
} from './mount';

/** What a sign says of a room for sale: that it is, or that it is `nextTo` one the viewer bought. */
type OfferKind = 'for-sale' | 'buy-more';

/** What a sign says of a room bought: that it is the viewer's or somebody else's, or was until it `isLost`. */
type BoughtKind = 'yours' | 'theirs' | 'was-yours' | 'was-theirs';

export type SignKind = OfferKind | BoughtKind;

/** A room's sign: where it hangs, and what it says. */
export type Sign = SignMount & { kind: SignKind };

/** A room with a sign. */
export type Signed = InRoomOf & { sign: Sign };

/** Whether the room of a sign of `kind` is bought. */
export const isSold = (kind: SignKind): kind is BoughtKind =>
  kind !== 'for-sale' && kind !== 'buy-more';

/** Whether a sign of `kind` is of a room bought that `isLost`. */
export const isOfLost = (kind: SignKind): boolean =>
  kind === 'was-yours' || kind === 'was-theirs';

/** The rooms bought, as the player of public ID `viewer` sees them; null for nobody. */
export type Lots = WithSold & { viewer: string | null };

/** The rooms bought, and by whom, read afresh each time. */
export type WithLots = { lots: () => Lots };

/** Whether the viewer bought the room of `key`. */
export const isViewers = ({ sold, viewer }: Lots, key: string): boolean =>
  viewer !== null && sold.get(key)?.owner === viewer;

/** `room`'s sides, an opening onto a room `isBought` marked as one. */
const sidesBeside = (
  walls: Doored,
  room: Room,
  isBought: (key: string) => boolean,
): Side[] =>
  sidesOf(walls, room).map((side) =>
    side.is === 'open' && isBought(roomKey(stepped(room, side.step)))
      ? { ...side, is: 'bought' }
      : side,
  );

/**
 * Where the sign of `room`, bought or for sale, hangs with the rooms `sold`, or
 * would if `lotSign` gave it one: just inside its way in, the opening onto a
 * room that was unsold when this one was bought. All is as that sale found it,
 * whose the corners are too, so that a sign stays where it hung.
 */
export function lotMount(walls: Doored, sold: WithSold, room: Room): SignMount {
  const turnOf = turnsIn(sold);
  const turn = turnOf(roomKey(room));
  const before: TurnOf = (key) => (turnOf(key) < turn ? turnOf(key) : Infinity);
  const sides = sidesBeside(walls, room, (key) => before(key) < Infinity);
  const slants = boughtFirst(walls.slants ?? STRAIGHT, before);
  return mountInside({ ...walls, slants }, room, sides);
}

/** The rooms one walks straight into from `room`: those it opens onto, and those it shares a corner's floor with. */
const nextTo = (walls: Doored, room: Room): Room[] => [
  ...STEPS.filter((step) => opens(walls, room, step)).map((step) =>
    stepped(room, step),
  ),
  ...throughCorners(walls.slants ?? STRAIGHT, room),
];

/**
 * Whether `room`, a bought one, says whose it is. Of its owner's rooms joined by
 * `nextTo`, those that are still there and those that are not each apart, the
 * last bought that has a wall for the sign says it for them all; a post is for a
 * room for sale alone.
 */
function tellsWhose(walls: Doored, lots: WithSold, room: Room): boolean {
  const { sold } = lots;
  const lot = sold.get(roomKey(room));
  const hasWall = (one: Room): boolean => !lotMount(walls, lots, one).onPost;
  if (lot === undefined || !hasWall(room)) return false;
  const wasLost = isLost(walls, room);
  const met = new Set([roomKey(room)]);
  const suite = [room];
  for (const one of suite) {
    for (const beside of nextTo(walls, one)) {
      const key = roomKey(beside);
      const next = sold.get(key);
      if (next?.owner !== lot.owner || met.has(key)) continue;
      if (isLost(walls, beside) !== wasLost) continue;
      if (next.seq > lot.seq && hasWall(beside)) return false;
      met.add(key);
      suite.push(beside);
    }
  }
  return true;
}

/**
 * `room`'s sign, given the rooms bought and `isEnd`, which says whether a room
 * is its floor's landing room — the one the floor above's hole drops a body
 * into — or its holed room. A bought room has one where it `tellsWhose` it is,
 * or was, if it `isLost` by now. Otherwise a room of the maze's own on floor 2
 * and below is for sale when no side of it holds a door, a portal's included,
 * every side but at most one is a closed wall or opens onto a bought room, the
 * floor's boundary counting as wall, and it is neither end. With nothing bought
 * those are dead ends, and no room of any path from landing to hole can ever
 * sell: its two ends never do, so each room between keeps two openings on sale.
 * `isEnd` is asked only of a room the walls alone leave for sale.
 *
 * A room `nextTo` a bought one is for sale to that one's owner alone, as "buy
 * more", so that nobody is walled in by a stranger: anybody else sees no sign in
 * it, and between rooms of two owners it is for sale to nobody. What else is for
 * sale, and where a sign hangs, is the same for every viewer.
 */
export function lotSign(
  walls: Doored,
  lots: Lots,
  room: Room,
  isEnd: (room: Room) => boolean,
): Sign | null {
  const key = roomKey(room);
  const { sold } = lots;
  if (sold.has(key)) {
    if (!tellsWhose(walls, lots, room)) return null;
    const whose = isViewers(lots, key) ? 'yours' : 'theirs';
    const kind = isLost(walls, room) ? (`was-${whose}` as const) : whose;
    return { ...lotMount(walls, lots, room), kind };
  }
  if (room.n < 2 || walls.isMetro?.(room) === true) return null;
  const sides = sidesBeside(walls, room, (beyond) => sold.has(beyond));
  const openings = sides.filter(({ is }) => is === 'open');
  const isDoored = sides.some(({ is }) => is === 'door');
  if (isDoored || openings.length > 1 || isEnd(room)) return null;
  const bought = nextTo(walls, room)
    .map((beside) => roomKey(beside))
    .filter((beside) => sold.has(beside));
  if (!bought.every((beside) => isViewers(lots, beside))) return null;
  return {
    ...lotMount(walls, lots, room),
    kind: bought.length > 0 ? 'buy-more' : 'for-sale',
  };
}

/** `lotSign`'s ends read off `holeOf`, which must know a room and the one over it. */
export const endsOf =
  (holeOf: HoleOf) =>
  (room: Room): boolean =>
    holeOf(room) !== null || isLanding(room, holeOf);

/**
 * The rooms of `view` with signs the eye may see. None hangs overhead, as a
 * holed room never sells.
 */
export function signsSeen(
  walls: Doored,
  lots: Lots,
  view: View,
  holeOf: HoleOf,
): Signed[] {
  const isEnd = endsOf(holeOf);
  return furnishedRooms(view).flatMap((room) => {
    const sign = lotSign(walls, lots, room, isEnd);
    return sign === null ? [] : [{ room, sign }];
  });
}

/**
 * A sale sign: 30 cm wide and 15 cm tall on floor 1, its middle 1.5 m up, so
 * that a body reads it from close by alone.
 */
const SIGN: BoardShape = { width: 0.06, height: 0.03, hungAt: 0.3 };

/** The board of the sign at `mount` in `room`, at `place` in the eye's frame. */
export const signFacets = (
  mount: SignMount,
  room: Room,
  place: Placed,
): Facet[] => boardFacets(mount, SIGN, room, place);

/** The post under the sign hung at `mount`, if it stands on one. */
export const signPost = (mount: SignMount, room: Room, place: Placed): Quad[] =>
  boardPost(mount, SIGN, room, place);
