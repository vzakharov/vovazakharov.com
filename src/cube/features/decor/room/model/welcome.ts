import { pick } from '@/kernel/shared/lib/collections';

import { UNALTERED } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import {
  endsOf,
  type Find,
  FIRST_PEN,
  type Heading,
  holesOf,
  type Located,
  lotSign,
  type LyingPen,
  MATCHBOX,
  maze,
  mazeBuilt,
  PEN_SHAPES,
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
  isOver,
  laidOn,
  pointOn,
  type Top,
  topsOf,
} from './find';
import { stoodIn } from './furnish';
import { penIn, writtenAt } from './pen';

type WithBox = { box: Find };
type WithPen = { pen: LyingPen };

/** What a world gives each of its players: a matchbox with a match in it, and a pen. */
export type Welcome = WithBox & WithPen;

/** How many places are tried along a top, and as many across it. */
const PLACES = 11;

/** How far the first pen lies from square to whoever stands in the middle of its room, in radians: put down, not laid out. */
const ASKEW = 0.5;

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

/** The place as far past the middle of `top` as `at` is short of it. */
function acrossTop({ quad }: Top, at: Vec3): Vec3 {
  const [x, y, z] = pointOn(quad, 0.5, 0.5);
  return [2 * x - at[0], y, 2 * z - at[2]];
}

/**
 * The place on `top` nearest `near` where a thing of `size` lies clear, turned
 * `askew` of the way a label is read from the middle of the room, if any.
 */
function placeOn(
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
    const place = laidOn(top, size, at, readable(at) + askew);
    if (place !== null) return place;
  }
  return null;
}

/**
 * The welcome matchbox in the first room of `settings` with a place for one: on
 * the widest top there that has it.
 */
function firstBox(settings: readonly Setting[]): Find | null {
  for (const setting of settings) {
    const { room, dress } = setting;
    const tops = topsOf(stoodIn(setting, themeOf(dress).decor)).toSorted(
      (a, b) => areaOf(b.quad) - areaOf(a.quad),
    );
    for (const top of tops) {
      const place = placeOn(top, MATCHBOX, MIDDLE);
      if (place !== null)
        return { room, ...place, as: 'matchbox', matches: 1, isWelcome: true };
    }
  }
  return null;
}

/**
 * What lies for the taking in `setting`'s room, as its floor furnishes it: the
 * matchbox of the world's welcome where that is, and no other find beside it.
 */
export const lyingIn = (setting: Setting, { box }: WithBox): Find | null =>
  roomKey(setting.room) === roomKey(box.room)
    ? box
    : findIn(setting, themeOf(setting.dress).decor);

/**
 * The welcome pen in the rooms of `settings`: on the first desk or lab bench
 * with a place for it that `box`, the matchbox, is not on, and where there is
 * none, across the top of that one from the matchbox.
 */
export function firstPen(
  settings: readonly Setting[],
  box: Find,
): LyingPen | null {
  const desks = settings
    .flatMap((setting) => {
      const { room, dress } = setting;
      const find = lyingIn(setting, { box });
      const { decor } = themeOf(dress);
      return writtenAt(setting, FIRST_PEN.kind, find, decor).map((tops) => ({
        room,
        tops,
        isUnderBox:
          find === box && tops.some(({ quad }) => isOver(quad, box.at)),
      }));
    })
    .toSorted((a, b) => Number(a.isUnderBox) - Number(b.isUnderBox));
  for (const { room, tops, isUnderBox } of desks) {
    for (const top of tops) {
      const near = isUnderBox ? acrossTop(top, box.at) : MIDDLE;
      const shape = PEN_SHAPES[FIRST_PEN.kind];
      const place = placeOn(top, shape, near, ASKEW);
      if (place !== null)
        return { room, ...place, as: 'pen', ...FIRST_PEN, isWelcome: true };
    }
  }
  return null;
}

/**
 * What `world` welcomes each player with, each thing in the first room that has
 * a place for it, floor by floor from floor 2 down, and on a floor by how few
 * steps through open walls the room is from the one a body falls into. A room
 * for sale is passed over: whoever bought it would have everybody's gift at
 * home.
 */
export async function welcomeIn(world: World): Promise<Welcome> {
  const walls = mazeBuilt(maze(world));
  const rolled = traits(world.seed);
  const nobodys = { ...pick(UNALTERED, 'sold'), viewer: null };

  /** What lies on the floors under `over`, all the rooms of one floor, where `found` is the matchbox if it lies higher up. */
  const firstUnder = async (
    over: readonly Room[],
    found: Find | null,
  ): Promise<Welcome> => {
    const holeOver = await holesOf(world, over);
    const [landing] = over.flatMap((room) => {
      const quarter = holeOver(room);
      return quarter === null ? [] : [under(room, quarter)];
    });
    if (landing === undefined) {
      throw new Error('No room of the world has a place for a gift');
    }
    const rooms = [...ringsFrom(walls, landing)].flat();
    const holeOf = await holesOf(world, [...over, ...rooms]);
    const isEnd = endsOf(holeOf);
    const settings = rooms
      .filter((room) => lotSign(walls, nobodys, room, isEnd) === null)
      .map((room) => settingOf(walls, rolled, room, holeOf(room)));
    const box = found ?? firstBox(settings);
    const pen = box && firstPen(settings, box);
    return box && pen ? { box, pen } : firstUnder(rooms, box);
  };

  return firstUnder([{ n: 1, x: 0n, y: 0n }], null);
}

/**
 * The pen lying in `setting`'s room beside `find`, what else lies there for the
 * taking: the world's welcome where that is, or else the room's own.
 */
export const penLyingIn = (
  setting: Setting,
  find: Find | null,
  { pen }: WithPen,
): LyingPen | null =>
  roomKey(setting.room) === roomKey(pen.room)
    ? pen
    : penIn(setting, find, themeOf(setting.dress));
