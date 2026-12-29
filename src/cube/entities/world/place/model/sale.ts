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
import { type Doored, type HoleOf, opens, type View } from '../../wall';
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
 * Where the sign of `room`, bought or for sale, hangs with the rooms `sold`:
 * just inside its way in, the opening onto a room that was unsold when this one
 * was bought.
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

/**
 * Whether whoever bought `room` has since bought on through one of its
 * openings: the room there, by the way in to both, says whose the two are.
 */
function isExtended(walls: Doored, { sold }: WithSold, room: Room): boolean {
  const lot = sold.get(roomKey(room));
  if (lot === undefined) return false;
  return STEPS.some((step) => {
    const beside = sold.get(roomKey(stepped(room, step)));
    return (
      beside?.owner === lot.owner &&
      beside.seq > lot.seq &&
      opens(walls, room, step)
    );
  });
}

/**
 * `room`'s sign, given the rooms bought and `isEnd`, which says whether a room
 * is its floor's landing room — the one the floor above's hole drops a body
 * into — or its holed room. A bought room's sign says whose it is, but one that
 * `isExtended` has none: of the rooms a player bought that open into one
 * another, only the last says so, the one the way in leads to. Otherwise a room
 * on floor 2 and below is for sale when no side of it holds a door, a portal's
 * included, every side but at most one is a closed wall or opens onto a bought
 * room, whoever's, the floor's boundary counting as wall, and it is neither
 * end; it reads "buy more" when it adjoins a room of the viewer's. With nothing
 * bought those are dead ends, and no room of any path from landing to hole can
 * ever sell: its two ends never do, so each room between keeps two openings on
 * sale. `isEnd` is asked only of a room the walls alone leave for sale. What is
 * for sale, and where its sign hangs, is the same for every viewer.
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
    if (isExtended(walls, lots, room)) return null;
    const kind = isViewers(lots, key) ? 'yours' : 'theirs';
    return { ...lotMount(walls, lots, room), kind };
  }
  if (room.n < 2) return null;
  const sides = sidesBeside(walls, room, (beyond) => sold.has(beyond));
  const openings = sides.filter(({ is }) => is === 'open');
  const isDoored = sides.some(({ is }) => is === 'door');
  if (isDoored || openings.length > 1 || isEnd(room)) return null;
  const isMore = sides.some(
    ({ is, step }) =>
      is === 'bought' && isViewers(lots, roomKey(stepped(room, step))),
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
