import assert from 'node:assert/strict';

import type { Ranged } from '@/kernel/shared/typings';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  CORNERS,
  cross,
  dot,
  face,
  maze,
  mazeDoored,
  minus,
  planted,
  type Quad,
  restroomSomewhere,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  slantLine,
  traits,
  type Vec3,
} from '@/cube/entities/world';
import {
  type Creature,
  CREATURES,
  type Stay,
  staysOf,
  strollIn,
  strollOf,
} from '@/cube/features/creatures';
import { equipped } from '@/cube/features/decor';

import type { eachNight, RoundOf } from './nights';
import type { NightScene } from './scene';

export const rolled = maze(planted);
const walls = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

const settings = new Map<string, Setting>();

/** A room as the page has it, the same setting each time. */
export function inside(room: Room): Setting {
  const key = roomKey(room);
  const setting =
    settings.get(key) ?? settingOf(walls, rolledTraits, room, null);
  settings.set(key, setting);
  return setting;
}

/** The slanted wall of a room, along the middle of it, if it has one. */
const slantIn = ({ room, cuts }: Setting): Quad[] =>
  CORNERS.filter((corner) => cuts[corner]).map((corner) => {
    const [{ u, v }, to] = slantLine(corner);
    const over: Vec3 = [to.u - u, 0, to.v - v];
    return face([u, 0, v], over, [0, CEILING_HEIGHT, 0], room, 'wall');
  });

/** A night of a creature out of a restroom of nobody's choice. */
export type RolledNight = {
  creature: Creature;
  night: number;
  nightLasts: number;
  stays: readonly Stay[];
  inside: (room: Room) => Setting;
  /** What there is to run into in a room, any slanted wall included: its faces, what lies flat on the floor left out. */
  solidsIn: (room: Room) => Quad[];
  sceneAt: (since: number) => NightScene;
};

/** `count` nights of the creature called `name`, each from a restroom on another floor, short ones and long. */
export async function nightsOut(
  name: string,
  count: number,
): Promise<RolledNight[]> {
  const creature = CREATURES.find((each) => each.name === name);
  if (creature === undefined) throw new Error(`No ${name}`);
  return Promise.all(
    Array.from({ length: count }, async (_, nth): Promise<RolledNight> => {
      const apart = BigInt(nth + 1);
      const home = restroomSomewhere(rolled, 9 + nth, {
        across: (apart * 0x9e_37_79_b9_7f_4a_7c_15n) % 2n ** 64n,
        down: (apart * 0xc2_b2_ae_3d_27_d4_eb_4fn) % 2n ** 64n,
      });
      if (home === null) throw new Error('No restroom there');
      const nightLasts = 900 + ((nth * 631) % 1740);
      const night = { night: nth, hangsIn: home.room, nightLasts };
      const asked = strollOf(creature, night);
      const visits =
        asked === null ? [] : await strollIn(planted, rolled, asked);
      const stays = staysOf(creature, night, visits);
      return {
        creature,
        night: nth,
        nightLasts,
        stays,
        inside,
        solidsIn: (room) => {
          const setting = inside(room);
          const { quads } = equipped(setting, themeOf(room.n));
          return [...quads, ...slantIn(setting)].filter(({ corners }) =>
            corners.some(([, up]) => up > 0.01),
          );
        },
        sceneAt: (since) => {
          const left = nightLasts - since;
          return {
            creature,
            night: nth,
            sinceDusk: since,
            untilDawn: left,
            climbedFor: Math.min(since, left, creature.climbTakes),
            epochMs: 1_798_190_400_000 + 1000 * since,
            stays,
            settingOf: inside,
          };
        },
      };
    }),
  );
}

/** Holds a creature to going about a night from its paper back to it, one stretch right after another and a room at a time. */
export function goesWithoutGap(
  night: RolledNight,
  nightOf: ReturnType<typeof eachNight<object, RoundOf<Ranged>>>,
): void {
  const { creature, nightLasts, stays } = night;
  const { roundOf } = nightOf(creature, night.night, stays);
  let now = creature.climbTakes;
  for (const stay of stays) {
    for (const { from, to } of roundOf(stay, night.inside(stay.room)).course) {
      assert.ok(Math.abs(from - now) < 1e-6);
      assert.ok(to >= from);
      now = to;
    }
    if (stay.leaves !== null) assert.ok(Math.abs(stay.to - now) < 1e-6);
  }
  assert.ok(Math.abs(now - (nightLasts - creature.climbTakes)) < 1e-6);
}

type Triangle = readonly [Vec3, Vec3, Vec3];
const trianglesOf = ({ corners: [a, b, c, d] }: Quad): Triangle[] => [
  [a, b, c],
  [a, c, d],
];

/** Whether the way from `from` to `to` goes through a triangle, its ends' last thousandth of a side left out. */
function pierces(from: Vec3, to: Vec3, [a, b, c]: Triangle): boolean {
  const way = minus(to, from);
  const [ab, ac] = [minus(b, a), minus(c, a)];
  const normal = cross(way, ac);
  const flat = dot(ab, normal);
  if (Math.abs(flat) < 1e-12) return false;
  const off = minus(from, a);
  const u = dot(off, normal) / flat;
  const over = cross(off, ab);
  const v = dot(way, over) / flat;
  const t = dot(ac, over) / flat;
  const spare = 1e-3 / Math.max(1e-6, Math.hypot(...way));
  return u > 0 && v > 0 && u + v < 1 && t > spare && t < 1 - spare;
}

type Box = readonly [least: Vec3, most: Vec3];
const boxOf = ({ corners }: Quad): Box => {
  const along = (axis: 0 | 1 | 2) => corners.map((corner) => corner[axis]);
  const all = [along(0), along(1), along(2)] as const;
  const least = all.map((parts) => Math.min(...parts));
  const most = all.map((parts) => Math.max(...parts));
  const [x = 0, y = 0, z = 0] = least;
  const [u = 0, up = 0, v = 0] = most;
  return [
    [x, y, z],
    [u, up, v],
  ];
};
const isNear = ([a, b]: Box, [c, d]: Box): boolean =>
  ([0, 1, 2] as const).every((axis) => a[axis] < d[axis] && c[axis] < b[axis]);

const isThrough = (one: Quad, other: Quad): boolean =>
  one.corners.some((from, nth) => {
    const to = one.corners[(nth + 1) % 4];
    return (
      to !== undefined &&
      trianglesOf(other).some((triangle) => pierces(from, to, triangle))
    );
  });

/** Those of `solids` that some face of `own` goes through. */
export function touching(
  own: readonly Quad[],
  solids: readonly Quad[],
): Quad[] {
  const boxed = own.map((quad) => [quad, boxOf(quad)] as const);
  return solids.filter((solid) => {
    const box = boxOf(solid);
    return boxed.some(
      ([one, near]) =>
        isNear(near, box) && (isThrough(one, solid) || isThrough(solid, one)),
    );
  });
}
