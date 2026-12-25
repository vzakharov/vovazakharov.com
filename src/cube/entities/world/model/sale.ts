import type { Doored } from './doorway';
import type { Placed } from './frame';
import { walledRooms } from './geometry';
import type { HoleOf } from './hole';
import { isLanding } from './landing';
import {
  boardFacets,
  boardPost,
  type BoardShape,
  farSide,
  type Mounted,
  type Side,
  sidesOf,
  type SignMount,
} from './mount';
import { appreciated } from './price';
import type { Facet, Quad } from './quad';
import { type InRoomOf, type Room, roomKey } from './room';
import { stepped, type View } from './rooms';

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

/** Rooms bought, by `roomKey`, each where its sign hung. */
export type Holdings = ReadonlyMap<string, SignMount>;

/**
 * The rooms anybody has bought, by `roomKey`, each with its sign and the
 * public ID it went to.
 */
export type Sold = ReadonlyMap<string, Mounted & { owner: string }>;

export type WithSold = { sold: Sold };

/** The rooms bought, as the player of public ID `viewer` sees them; null for nobody. */
export type Lots = WithSold & { viewer: string | null };

/** The rooms bought, and by whom, read afresh each time. */
export type WithLots = { lots: () => Lots };

/** Whether the viewer bought the room of `key`. */
export const isViewers = ({ sold, viewer }: Lots, key: string): boolean =>
  viewer !== null && sold.get(key)?.owner === viewer;

/** What a room sells for on the deep floors, however small, before its price is rounded. */
const LOWEST_PRICE = 100;

/**
 * How many times less a room costs than one on the floor above: such that floor
 * 10, where the arcades are, is past what gifts alone ever leave a player with,
 * and floor 11 is not.
 */
const PER_FLOOR = 5.6;

/** A room of floor `n`'s price, in whole cubles. */
export const priceOf = (n: number): number =>
  appreciated(LOWEST_PRICE, n, PER_FLOOR);

/**
 * `room`'s sign, given the rooms bought and `isEnd`, which says whether a room
 * is its floor's landing room — the one the floor above's hole drops a body
 * into — or its holed room. A bought room's sign says whose it is where it
 * hung. Otherwise a room on floor 2 and below is for sale when no side of it
 * holds a door, a portal's included, every side but at most one is a closed
 * wall or opens onto a bought room, whoever's, the floor's boundary counting
 * as wall, and it is neither end; it reads "buy more" when it adjoins a room
 * of the viewer's. With nothing bought those are dead ends, and no room of any
 * path from landing to hole can ever sell: its two ends never do, so each room
 * between keeps two openings on sale. `isEnd` is asked only of a room the
 * walls alone leave for sale. What is for sale, and where its sign hangs, is
 * the same for every viewer.
 */
export function lotSign(
  walls: Doored,
  lots: Lots,
  room: Room,
  isEnd: (room: Room) => boolean,
): Sign | null {
  const key = roomKey(room);
  const { sold } = lots;
  const lot = sold.get(key);
  if (lot !== undefined)
    return { ...lot.mount, kind: isViewers(lots, key) ? 'yours' : 'theirs' };
  if (room.n < 2) return null;
  const sides = sidesOf(walls, room).map((side) => ({
    ...side,
    beyond: side.is === 'open' ? roomKey(stepped(room, side.step)) : '',
  }));
  const seen = sides.map(
    ({ beyond, ...side }): Side =>
      sold.has(beyond) ? { ...side, is: 'bought' } : side,
  );
  const openings = seen.filter((side) => side.is === 'open');
  const isDoored = seen.some((side) => side.is === 'door');
  if (isDoored || openings.length > 1 || isEnd(room)) return null;
  return {
    ...farSide(seen, openings[0]),
    kind: sides.some(({ beyond }) => isViewers(lots, beyond))
      ? 'buy-more'
      : 'for-sale',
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
