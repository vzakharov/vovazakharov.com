/** Where in the cube a rehearsal's scenes are set, and where its players stand. */
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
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
  type Setting,
  settingOf,
  type Signed,
  stepped,
  STEPS,
  traits,
  type Vec3,
  wallsAround,
} from '@/cube/entities/world';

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

/** The first room for sale in a corner of floor `n`, `across` a side, at the world's birth, and its sign. */
export async function forSaleOn(n: number, across: number): Promise<Signed> {
  const rooms = cornerOf(n, across);
  const isEnd = endsOf(
    await holesOf(planted, [...rooms, ...rooms.map((room) => parent(room))]),
  );
  const lots = { sold: new Map(), viewer: null };
  for (const room of rooms) {
    const sign = lotSign(walls, lots, room, isEnd);
    if (sign !== null) return { room, sign };
  }
  throw new Error('No room searched is for sale');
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

/** The rooms for sale among `rooms`, all of one floor, at the world's birth, with their signs. */
export async function forSaleAmong(rooms: readonly Room[]): Promise<Signed[]> {
  const over = rooms.map(({ n, x, y }) => ({ n: n - 1, x: x / 2n, y: y / 2n }));
  const isEnd = endsOf(await holesOf(planted, [...rooms, ...over]));
  const unsold = { sold: new Map(), viewer: null };
  return rooms.flatMap((room) => {
    const sign = lotSign(walls, unsold, room, isEnd);
    return sign === null ? [] : [{ room, sign }];
  });
}

/** A room that goes on sale to whoever bought that of `lot`, one step from it; null where none does. */
export async function moreBeside(lot: Signed): Promise<Signed | null> {
  const beside = STEPS.filter((step) => opens(walls, lot.room, step)).map(
    (step) => stepped(lot.room, step),
  );
  const over = beside.map((room) => parent(room));
  const isEnd = endsOf(await holesOf(planted, [...beside, ...over]));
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
