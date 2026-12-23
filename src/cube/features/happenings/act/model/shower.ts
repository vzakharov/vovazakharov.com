import type { WithAlong } from '@/scene/shared/lib/plane';

import {
  face,
  minus,
  plus,
  type Quad,
  type Room,
  type Setting,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  about,
  bar,
  block,
  inLane,
  type Made,
  onSide,
  panel,
  puff,
  shutSides,
  type Side,
  SIDE_FRAMES,
  sideAt,
} from '../../solid';
import { pick } from '../lib/pick';
import { playing } from './schedule';
import { type Act, NOTHING, type Run, shown } from './staging';

const METAL: Made = { stuff: 'metal', tint: 0xb4_b8_bc };
const ENAMEL: Made = { stuff: 'plastic', tint: 0xe6_e4_da };
const RUNNING: Made = { stuff: 'glass', tint: 0xa8_d0_e4 };
const FROTH: Made = { stuff: 'paper', tint: 0xe4_f0_f4 };
const SLOT: Made = { stuff: 'rubber' };
/** Hot, then cold. */
const TAPS = [0xc0_24_1c, 0x1c_4c_b0] as const;
const CURTAINS = [0xe8_c8_4a, 0xd8_7a_86, 0x5c_a8_9c, 0xe4_dc_c8] as const;

/**
 * The tray, in room sides: how far out from its wall the water falls in it,
 * how far each way along the wall it goes — short of the hole a quarter of
 * the room may have, wherever in the lane it stands — and its rim.
 */
const TRAY = { out: 0.24, deep: 0.38, half: 0.125, rim: 0.014, high: 0.024 };
/** How high the rose hangs, and how far the holes in it go. */
const ROSE = { up: 0.42, half: 0.05 } as const;
const RAIL_UP = 0.405;
const JETS = 18;
/** How far apart along its jet a drop follows a drop, and how long each is. */
const DROPS = { apart: 0.13, long: 0.055 } as const;
/** A drop's three corners, about its middle. */
const DROP_RIM = [0, 1, 2].map((corner): Vec3 => {
  const turn = (2 * Math.PI * corner) / 3;
  return [0.0026 * Math.cos(turn), 0, 0.0026 * Math.sin(turn)];
});
/** Room sides a second. */
const FALLS = 1.1;
/** The water standing in the tray. */
const POOL_UP = 0.013;

/** Where a shower is: its side of the room, and how far along it. */
type Stand = WithAlong & { side: Side };

/** Null in a room with no wall to hang it on. */
function standOf(setting: Setting, chance: Run['chance']): Stand | null {
  const side = sideAt(shutSides(setting), chance('side'));
  return side === null ? null : { side, along: inLane(chance('u')) };
}

/** The foot of `stand`'s water. */
const footOf = (setting: Setting, { side, along }: Stand): Vec3 =>
  onSide(setting, side, along, 0, TRAY.out);

/** The place `aside` of the shower's middle along its wall, `up`, and `out` from the wall. */
type Placing = (aside: number, up: number, out: number) => Vec3;

/** The tray, the water standing in it and its drain. */
function tray(room: Room, at: Placing): Quad[] {
  const { half, deep, rim, high } = TRAY;
  const edge = (from: Vec3, to: Vec3) =>
    bar(room, [from, to], [high, rim], UP, ENAMEL);
  const [near, far] = [rim / 2, deep - rim / 2];
  const [left, right] = [-half + rim / 2, half - rim / 2];
  const level = (
    [a, b]: readonly [number, number],
    [near_, far_]: readonly [number, number],
    up: number,
    made: Made,
  ) =>
    panel(
      room,
      [at(a, up, far_), at(b, up, far_), at(b, up, near_), at(a, up, near_)],
      made,
    );
  return [
    ...edge(at(-half, high / 2, near), at(half, high / 2, near)),
    ...edge(at(-half, high / 2, far), at(half, high / 2, far)),
    ...edge(at(left, high / 2, rim), at(left, high / 2, deep - rim)),
    ...edge(at(right, high / 2, rim), at(right, high / 2, deep - rim)),
    level([-half, half], [0, deep], POOL_UP, RUNNING),
    level([-0.022, 0.022], [0.3, 0.344], POOL_UP + 0.001, METAL),
    ...[0.309, 0.322, 0.335].map((out) =>
      level([-0.016, 0.016], [out - 0.003, out + 0.003], POOL_UP + 0.002, SLOT),
    ),
  ];
}

/** The pipe up the wall with its two taps, the arm and the rose. */
function plumbing(room: Room, at: Placing, along: Vec3): Quad[] {
  const bend = at(0, ROSE.up + 0.018, 0.014);
  const rose = at(0, ROSE.up, TRAY.out);
  return [
    ...bar(room, [at(0, 0.2, 0.014), bend], [0.01, 0.01], along, METAL),
    ...bar(
      room,
      [bend, at(0, ROSE.up + 0.018, TRAY.out)],
      [0.01, 0.01],
      along,
      METAL,
    ),
    ...[0, Math.PI / 4].flatMap((turn) =>
      block(room, rose, [0.092, 0.012, 0.092], about(UP, turn), METAL),
    ),
    ...bar(
      room,
      [at(-0.05, 0.2, 0.016), at(0.05, 0.2, 0.016)],
      [0.016, 0.016],
      UP,
      METAL,
    ),
    ...TAPS.flatMap((tint, tap) => {
      const aside = tap === 0 ? -0.05 : 0.05;
      const knob = at(aside, 0.2, 0.036);
      const spoke = (way: Vec3) =>
        bar(
          room,
          [minus(knob, times(way, 0.017)), plus(knob, times(way, 0.017))],
          [0.007, 0.007],
          UP,
          METAL,
        );
      return [
        ...spoke(along),
        ...spoke(UP),
        ...bar(room, [knob, at(aside, 0.2, 0.043)], [0.01, 0.01], UP, {
          stuff: 'plastic',
          tint,
        }),
      ];
    }),
  ];
}

const FOLDS = 14;

/** The rail round the tray, and the curtain drawn along one side of it, stirred by the steam. */
function curtain(
  room: Room,
  at: Placing,
  hung: -1 | 1,
  tint: number,
  age: number,
): Quad[] {
  const { half, deep } = TRAY;
  const rod = (from: Vec3, to: Vec3) =>
    bar(room, [from, to], [0.006, 0.006], UP, METAL);
  const aside = half - 0.004;
  const fold = (index: number, up: number): Vec3 => {
    const low = up < 0.1 ? 1 : 0.55;
    const stirs = up < 0.1 ? 0.004 * Math.sin(1.3 * age + 0.9 * index) : 0;
    return at(
      hung * (aside - 0.009 * low * (index % 2) + stirs - 0.004),
      up,
      0.012 + ((deep - 0.02) * index) / FOLDS,
    );
  };
  return [
    ...rod(at(-aside, RAIL_UP, 0), at(-aside, RAIL_UP, deep)),
    ...rod(at(aside, RAIL_UP, 0), at(aside, RAIL_UP, deep)),
    ...rod(at(-aside, RAIL_UP, deep), at(aside, RAIL_UP, deep)),
    ...Array.from({ length: FOLDS }, (_, index) => {
      const [a, b] = [fold(index, 0.03), fold(index + 1, 0.03)];
      const [c, d] = [
        fold(index + 1, RAIL_UP - 0.004),
        fold(index, RAIL_UP - 0.004),
      ];
      const made = { stuff: 'fabric', tint } as const;
      return [panel(room, [a, b, c, d], made), panel(room, [d, c, b, a], made)];
    }).flat(),
  ];
}

/** The water: drops down every jet, and the froth where they strike. */
function falling(room: Room, foot: Vec3, age: number): Quad[] {
  return Array.from({ length: JETS }, (_, jet) => {
    const turn = 2.4 * jet;
    const spread = Math.sqrt((jet + 0.5) / JETS);
    const under = (height: number): Vec3 => {
      // The jets open out a little on their way down.
      const out = ROSE.half * spread * (1.5 - (0.5 * height) / ROSE.up);
      return plus(foot, [out * Math.cos(turn), height, out * Math.sin(turn)]);
    };
    const fallen = (FALLS * age + 0.37 * jet) % DROPS.apart;
    const count = Math.ceil((ROSE.up - POOL_UP) / DROPS.apart);
    const drops = Array.from({ length: count }, (__, drop) => {
      const head = ROSE.up - 0.006 - fallen - drop * DROPS.apart;
      const low = Math.max(POOL_UP, head - DROPS.long);
      if (head <= low) return [];
      return [0, 1, 2].map((edge) => {
        const [near = [0, 0, 0], far = [0, 0, 0]] = [
          DROP_RIM[edge],
          DROP_RIM[(edge + 1) % 3],
        ];
        const [bottom, top] = [under(low), under(head)];
        return panel(
          room,
          [
            plus(bottom, far),
            plus(bottom, near),
            plus(top, near),
            plus(top, far),
          ],
          RUNNING,
        );
      });
    }).flat();
    // A splash takes three sizes, one after the other.
    const size = 0.004 * (1 + (Math.floor(9 * age + 1.7 * jet) % 3));
    const [x, , z] = under(0);
    const splash = face(
      [x - size, POOL_UP + 0.0025, z - size],
      [0, 0, 2 * size],
      [2 * size, 0, 0],
      room,
      FROTH.stuff,
      FROTH.tint,
    );
    return [...drops, splash];
  }).flat();
}

const WISPS = 6;
/** Seconds a wisp of steam lasts. */
const WISP_LASTS = 3.6;

/** Steam off the tray, one wisp after another. */
function steam(room: Room, foot: Vec3, age: number): Quad[] {
  return Array.from({ length: WISPS }, (_, wisp) => {
    const turn = age / WISP_LASTS + wisp / WISPS;
    const life = Math.floor(turn);
    return puff(
      room,
      plus(foot, [0, 0.06, 0]),
      { rises: 0.3, drifts: 0.09, swells: 0.026 },
      wisp + WISPS * life,
      turn - life,
      WISP_LASTS,
    );
  }).flat();
}

/**
 * A shower left running: a tray with the water standing in it, a pipe and
 * taps on the wall behind, a rose, a curtain drawn aside, and steam.
 */
export const shower: Act = ({ setting, age, chance }) => {
  const stand = standOf(setting, chance);
  if (stand === null) return NOTHING;
  const { room } = setting;
  const { side, along } = stand;
  const at: Placing = (aside, up, out) =>
    onSide(setting, side, along + aside, up, out);
  const foot = footOf(setting, stand);
  return shown([
    ...tray(room, at),
    ...plumbing(room, at, SIDE_FRAMES[side].along),
    ...curtain(
      room,
      at,
      chance('way') < 0.5 ? -1 : 1,
      pick(CURTAINS, chance('paint')),
      age,
    ),
    ...falling(room, foot, age),
    ...steam(room, foot, age),
  ]);
};

/** A shower running: the foot of its water, and when it stops, in seconds since the epoch. */
export type Running = { foot: Vec3; until: number };

/** The shower running in `setting`'s room on floor `n` at `now`, if one is. */
export function showerIn(
  setting: Setting,
  n: number,
  now: number,
): Running | null {
  const plan = playing(setting, n, 'lingering', now);
  if (plan?.kind !== 'shower') return null;
  const stand = standOf(setting, plan.chance);
  return stand === null
    ? null
    : { foot: footOf(setting, stand), until: plan.sinceEpoch + plan.lastsFor };
}
