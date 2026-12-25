import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  type Heading,
  holesOf,
  type Located,
  MATCHBOX,
  maze,
  mazeDoored,
  type Quad,
  ringsFrom,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  traits,
  under,
  type Vec3,
  type World,
} from '@/cube/entities/world';

import { boundsOf } from '../../place';
import {
  findIn,
  type Footprint,
  pointOn,
  restsAt,
  type Top,
  topsOf,
} from './find';
import { stoodIn } from './furnish';

/** How many places are tried along a top, and as many across it. */
const PLACES = 11;

/** How much ground `quad`, flat, takes up. */
function areaOf(quad: Quad): number {
  const { least, most } = boundsOf([quad]);
  return (most[0] - least[0]) * (most[2] - least[2]);
}

const MIDDLE: Vec3 = [0.5, 0, 0.5];

/** How far `a` is from `b`, along the floor. */
export const acrossFloor = (a: Vec3, b: Vec3): number =>
  Math.hypot(a[0] - b[0], a[2] - b[2]);

/** The way a box at `at` lies for its label to be read from the middle of the room. */
const readable = ([x, , z]: Vec3): number => Math.atan2(x - 0.5, 0.5 - z);

/**
 * The place on `top` nearest `near` where a thing of `size` lies clear, turned
 * `askew` of the way a label is read from the middle of the room, if any.
 */
export function placeOn(
  top: Top,
  size: Footprint,
  near: Vec3,
  askew = 0,
): (Located & Heading) | null {
  const shares = Array.from(
    { length: PLACES },
    (_, i) => (i + 1) / (PLACES + 1),
  );
  const places = shares
    .flatMap((s) => shares.map((t) => pointOn(top.quad, s, t)))
    .toSorted((a, b) => acrossFloor(a, near) - acrossFloor(b, near));
  for (const at of places) {
    const yaw = readable(at) + askew;
    const y = restsAt(top, size, at, yaw);
    if (y !== null) return { at: [at[0], y, at[2]], yaw };
  }
  return null;
}

/** The welcome matchbox on the widest top in `setting`'s room that has a place for it, if any. */
function welcomeOn(setting: Setting): Find | null {
  const { decor } = themeOf(setting.room.n);
  const tops = topsOf(stoodIn(setting, decor)).toSorted(
    (a, b) => areaOf(b.quad) - areaOf(a.quad),
  );
  for (const top of tops) {
    const place = placeOn(top, MATCHBOX, MIDDLE);
    if (place !== null) {
      const { room } = setting;
      return { room, ...place, as: 'matchbox', matches: 1, isWelcome: true };
    }
  }
  return null;
}

/**
 * The matchbox `world` welcomes each player with: on a thing in the first room
 * that has a place for one, floor by floor from floor 2 down, and on a floor
 * by how few steps through open walls the room is from the one a body falls
 * into.
 */
export async function welcomeIn(world: World): Promise<Find> {
  const walls = mazeDoored(maze(world.seed));
  const rolled = traits(world.seed);

  /** The first on the floor under `over`, all the rooms of one floor, or on those below. */
  const firstUnder = async (over: readonly Room[]): Promise<Find> => {
    const holeOver = await holesOf(world, over);
    const [landing] = over.flatMap((room) => {
      const quarter = holeOver(room);
      return quarter === null ? [] : [under(room, quarter)];
    });
    if (landing === undefined) {
      throw new Error('No room of the world has a place for a matchbox');
    }
    const rooms = [...ringsFrom(walls, landing)].flat();
    const holeOf = await holesOf(world, rooms);
    for (const room of rooms) {
      const welcome = welcomeOn(settingOf(walls, rolled, room, holeOf(room)));
      if (welcome !== null) return welcome;
    }
    return firstUnder(rooms);
  };

  return firstUnder([{ n: 1, x: 0n, y: 0n }]);
}

/**
 * What lies for the taking in `setting`'s room, as its floor furnishes it: the
 * world's `welcome` where that is, and no other find beside it.
 */
export const lyingIn = (setting: Setting, welcome: Find): Find | null =>
  roomKey(setting.room) === roomKey(welcome.room)
    ? welcome
    : findIn(setting, themeOf(setting.room.n).decor);
