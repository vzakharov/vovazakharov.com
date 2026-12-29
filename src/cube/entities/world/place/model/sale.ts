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
import {
  type Doored,
  type HoleOf,
  opens,
  STRAIGHT,
  throughCorners,
  type View,
} from '../../wall';
import { walledRooms } from './geometry';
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

/**
 * What a sign says: a room for sale, one for sale that adjoins a room the
 * viewer bought, a room the viewer bought, or one somebody else did.
 */
const SIGN_KINDS = ['for-sale', 'buy-more', 'yours', 'theirs'] as const;
export type SignKind = (typeof SIGN_KINDS)[number];

/** A room's sign: where it hangs, and what it says. */
export type Sign = SignMount & { kind: SignKind };

/** A room with a sign. */
export type Signed = InRoomOf & { sign: Sign };

/** Whether the room of a sign of `kind` is bought. */
export const isSold = (kind: SignKind): kind is 'yours' | 'theirs' =>
  kind === 'yours' || kind === 'theirs';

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
 * room that was unsold when this one was bought.
 */
export function lotMount(
  walls: Doored,
  { sold }: WithSold,
  room: Room,
): SignMount {
  const turn = sold.get(roomKey(room))?.seq ?? Infinity;
  const sides = sidesBeside(
    walls,
    room,
    (key) => (sold.get(key)?.seq ?? Infinity) < turn,
  );
  return mountInside(walls, room, sides);
}

/** The rooms one walks into from `room` across nobody else's: those it opens onto, and those it shares a corner's floor with. */
const nextTo = (walls: Doored, room: Room): Room[] => [
  ...STEPS.filter((step) => opens(walls, room, step)).map((step) =>
    stepped(room, step),
  ),
  ...throughCorners(walls.slants ?? STRAIGHT, room),
];

/**
 * Whether `room` is kept from the viewer: once a room it shares a corner's
 * floor with is bought, only that room's owner may buy it, their floor and its
 * own being one there.
 */
function isKept(walls: Doored, lots: Lots, room: Room): boolean {
  const bought = throughCorners(walls.slants ?? STRAIGHT, room)
    .map((beside) => roomKey(beside))
    .filter((key) => lots.sold.has(key));
  return bought.length > 0 && !bought.some((key) => isViewers(lots, key));
}

/**
 * Whether `room`, a bought one, says whose it is: of its owner's rooms that one
 * walks through from it, itself among them, the last bought that has a wall for
 * a sign says it for all. Where none has a wall none says it, a post being no
 * place for it.
 */
function tellsWhose(walls: Doored, lots: WithSold, room: Room): boolean {
  const { sold } = lots;
  const lot = sold.get(roomKey(room));
  const hasWall = (one: Room): boolean => !lotMount(walls, lots, one).onPost;
  if (lot === undefined || !hasWall(room)) return false;
  const met = new Set([roomKey(room)]);
  const suite = [room];
  for (const one of suite) {
    for (const beside of nextTo(walls, one)) {
      const key = roomKey(beside);
      const next = sold.get(key);
      if (next?.owner !== lot.owner || met.has(key)) continue;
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
 * into — or its holed room. A bought room has one where it `tellsWhose` it is.
 * Otherwise a room on floor 2 and below is for sale when no side of it holds a
 * door, a portal's included, every side but at most one is a closed wall or
 * opens onto a bought room, whoever's, the floor's boundary counting as wall,
 * and it is neither end; it reads "buy more" when it is `nextTo` a room of the
 * viewer's. With nothing bought those are dead ends, and no room of any path
 * from landing to hole can ever sell: its two ends never do, so each room
 * between keeps two openings on sale. `isEnd` is asked only of a room the walls
 * alone leave for sale. What is for sale, and where its sign hangs, is the same
 * for every viewer, but for a room that `isKept`, which has no sign to anyone
 * it is kept from.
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
    const kind = isViewers(lots, key) ? 'yours' : 'theirs';
    return { ...lotMount(walls, lots, room), kind };
  }
  if (room.n < 2) return null;
  const sides = sidesBeside(walls, room, (beyond) => sold.has(beyond));
  const openings = sides.filter(({ is }) => is === 'open');
  const isDoored = sides.some(({ is }) => is === 'door');
  if (isDoored || openings.length > 1 || isEnd(room)) return null;
  if (isKept(walls, lots, room)) return null;
  const isMore = nextTo(walls, room).some((beside) =>
    isViewers(lots, roomKey(beside)),
  );
  return {
    ...mountInside(walls, room, sides),
    kind: isMore ? 'buy-more' : 'for-sale',
  };
}

/** `lotSign`'s ends read off `holeOf`, which must know a room and the one over it. */
export const endsOf =
  (holeOf: HoleOf) =>
  (room: Room): boolean =>
    holeOf(room) !== null || isLanding(room, holeOf);

/** The rooms with signs among those whose walls `view` draws. */
export function signsSeen(
  walls: Doored,
  lots: Lots,
  view: View,
  holeOf: HoleOf,
): Signed[] {
  const isEnd = endsOf(holeOf);
  return walledRooms(view).flatMap((room) => {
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
