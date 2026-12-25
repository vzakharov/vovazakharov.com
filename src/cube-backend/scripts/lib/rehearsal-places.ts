/** Where in the cube a rehearsal's scenes are set, and where its players stand. */
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { themeOf } from '@/cube/entities/theme';
import {
  DOORWAY_CLEAR,
  endsOf,
  type Facing,
  holesOf,
  lookingOut,
  lotSign,
  maze,
  mazeDoored,
  opens,
  parent,
  planted,
  type Pose,
  type Room,
  roomBeyond,
  roomKey,
  seenFrom,
  type Setting,
  settingOf,
  type Signed,
  stepped,
  STEPS,
  traits,
  type Vec3,
  wallsAround,
} from '@/cube/entities/world';
import { findIn } from '@/cube/features/decor';

const walls = mazeDoored(maze(planted.seed));
const roomTraits = traits(planted.seed);

/** A pose in the middle of `room`, looking out of it. */
export const eyeOut = (room: Room): Pose => lookingOut(walls, [room]);

/** The rooms of a corner of floor `n`, `across` a side. */
const cornerOf = (n: number, across: number): Room[] =>
  Array.from({ length: across ** 2 }, (_, at) => ({
    n,
    x: BigInt(at % across),
    y: BigInt(Math.floor(at / across)),
  }));

/** The rooms of a corner of floor `n`, `across` a side, set as they are at the world's birth. */
export async function settingsOf(
  n: number,
  across: number,
): Promise<Setting[]> {
  const rooms = cornerOf(n, across);
  const holeOf = await holesOf(planted, rooms);
  return rooms.map((room) => settingOf(walls, roomTraits, room, holeOf(room)));
}

/** The room open to the most of those round it in a corner of floor `n`, `across` a side. */
export function openestOn(n: number, across: number): Room {
  const openings = (room: Room) =>
    STEPS.filter((step) => opens(walls, room, step)).length;
  const [room] = cornerOf(n, across).toSorted(
    (a, b) => openings(b) - openings(a),
  );
  if (room === undefined) throw new Error('No room was searched');
  return room;
}

/** The rooms an eye in `room` sees into, no farther than `reach`, by key. */
export const inSightOf = (room: Room, reach: number): ReadonlySet<string> =>
  new Set(seenFrom(room, reach, walls).map((one) => roomKey(one)));

/** The `skip`th of `settings` that `find` finds anything in, and what it finds. */
export function nthIn<Found>(
  settings: readonly Setting[],
  find: (setting: Setting) => Found | null,
  skip: number,
): { room: Room; found: Found } {
  const all = settings.flatMap((setting) => {
    const found = find(setting);
    const { room } = setting;
    return found === null ? [] : [{ room, found }];
  });
  const nth = all[skip];
  if (nth === undefined) throw new Error('No room searched holds it');
  return nth;
}

/** The ends `lotSign` asks of `rooms`, at the world's birth. */
const endsAmong = async (rooms: readonly Room[]) =>
  endsOf(
    await holesOf(planted, [...rooms, ...rooms.map((room) => parent(room))]),
  );

/** The rooms for sale among `rooms`, all of one floor, at the world's birth, with their signs. */
export async function forSaleAmong(rooms: readonly Room[]): Promise<Signed[]> {
  const isEnd = await endsAmong(rooms);
  const unsold = { sold: new Map(), viewer: null };
  return rooms.flatMap((room) => {
    const sign = lotSign(walls, unsold, room, isEnd);
    return sign === null ? [] : [{ room, sign }];
  });
}

/** The first room for sale in a corner of floor `n`, `across` a side, at the world's birth, and its sign. */
export async function forSaleOn(n: number, across: number): Promise<Signed> {
  const [first] = await forSaleAmong(cornerOf(n, across));
  if (first === undefined) throw new Error('No room searched is for sale');
  return first;
}

/** A room that goes on sale to whoever bought that of `lot`, one step from it; null where none does. */
export async function moreBeside(lot: Signed): Promise<Signed | null> {
  const beside = STEPS.filter((step) => opens(walls, lot.room, step)).map(
    (step) => stepped(lot.room, step),
  );
  const isEnd = await endsAmong(beside);
  const owner = 'them';
  const sold = new Map([[roomKey(lot.room), { mount: lot.sign, owner }]]);
  for (const room of beside) {
    const sign = lotSign(walls, { sold, viewer: owner }, room, isEnd);
    if (sign?.kind === 'buy-more') return { room, sign };
  }
  return null;
}

/** An eye in `room` at `u`, `v`, looking at `target` in its frame. */
export function eyeOn(room: Room, u: number, v: number, target: Vec3): Pose {
  const [du, dv] = [target[0] - u, target[2] - v];
  return {
    ...room,
    u,
    v,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: Math.atan2(dv, du),
    elevation: Math.atan2(target[1] - EYE_HEIGHT, Math.hypot(du, dv)),
  };
}

/** An eye in `room`, `back` behind its middle, looking into `next`, a room beside it. */
export function eyeToward(room: Room, next: Room, back = 0): Pose {
  const [east, south] = [Number(next.x - room.x), Number(next.y - room.y)];
  return eyeOn(room, 0.5 - back * east, 0.5 - back * south, [
    0.5 + east,
    0.9 * EYE_HEIGHT,
    0.5 + south,
  ]);
}

/** An eye `away` from `target`, on the side of the room's middle. */
export function eyeBy(room: Room, target: Vec3, away: number): Pose {
  const [du, dv] = [0.5 - target[0], 0.5 - target[2]];
  const far = Math.max(0.01, Math.hypot(du, dv));
  return eyeOn(
    room,
    target[0] + (away * du) / far,
    target[2] + (away * dv) / far,
    target,
  );
}

/** How high a sign's middle hangs, in room sides. */
const SIGN_AT = 0.3;

/** An eye by the sign of a room for sale, near enough to press it. */
export const eyeBySign = ({ room, sign: { at } }: Signed): Pose =>
  eyeBy(room, [at.u, SIGN_AT, at.v], 0.3);

/** An eye by the `turn`th matchbox of `matches` at least among `settings`. */
export function eyeByBox(
  settings: readonly Setting[],
  turn: number,
  matches = 1,
): Pose {
  const { room, found } = nthIn(
    settings,
    (setting) => {
      const find = findIn(setting, themeOf(setting.room.n).decor);
      return find?.as === 'matchbox' && find.matches >= matches ? find : null;
    },
    turn,
  );
  return eyeBy(room, found.at, 0.17);
}

/** How far along its wall the middle of a doorway is. */
const DOORWAY = (DOORWAY_CLEAR.from + DOORWAY_CLEAR.to) / 2;

/** An eye `away` from `door`, on the side it is gone through from, looking at it. */
export function eyeBefore(door: Facing, away: number): Pose {
  const { isEast, toward } = door;
  const room = roomBeyond({ ...door, toward: toward === 1 ? -1 : 1 });
  const line = toward === 1 ? 1 : 0;
  const across = line - toward * away;
  return isEast
    ? eyeOn(room, across, DOORWAY, [line, 0.27, DOORWAY])
    : eyeOn(room, DOORWAY, across, [DOORWAY, 0.27, line]);
}

/** The rooms of a shortest walk from `room` to one `far` rooms off on its floor. */
export function walkFrom(room: Room, far: number): Room[] {
  const seen = new Set([roomKey(room)]);
  let ways = [[room]];
  for (let step = 0; step < far; step += 1) {
    ways = ways.flatMap((way) => {
      const last = way.at(-1) ?? room;
      const around = wallsAround(last);
      return STEPS.flatMap((to, side) => {
        const wall = around[side];
        const next = stepped(last, to);
        if (wall === undefined || seen.has(roomKey(next))) return [];
        if (!opens(walls, last, to) && !walls.isDoor(wall)) return [];
        seen.add(roomKey(next));
        return [[...way, next]];
      });
    });
  }
  const [way] = ways;
  if (way === undefined) throw new Error('The walk leads nowhere');
  return way;
}
