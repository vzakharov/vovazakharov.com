import {
  clamp,
  clamp01,
  lerp,
  ramp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';
import type { Placed } from '@/scene/shared/lib/plane';

import { plus, SHEET_SIZE, times, type Vec3 } from '@/cube/entities/world';
import { heading, type RoomSound, shown } from '@/cube/features/happenings';

import type { CreatureAct, NightScene } from '../../../scene';
import { FILLING, idling, LAPPED_UP, MUG_ACTS, POURS } from '../../acts';
import {
  amid,
  AS_DRAWN,
  bodyOf,
  gestured,
  type Held,
  hung,
  type Part,
  PAW_UP,
  type Placing,
  type Stance,
  type Stepping,
  TUCKED,
} from '../../figure';
import {
  COMING_TAKES,
  MUG_PLACES,
  nightOf,
  OUTSIDE,
  type Standing,
  type Stretch,
  strolled,
} from '../../night';
import { splashed } from './water';

/** A pixel of the drawing, in room sides, off the paper and on it. */
const PER_PIXEL = { out: 1 / 6000, pinned: SHEET_SIZE.long / 1600 };
/** The sheet's middle, from the soles and from the mug's own middle, as it was drawn on it. */
const SHEET_MIDDLE = { up: 745, right: -80 };

/** Pixels it goes in two steps, and how high it picks its feet up. */
const STRIDE = 260;
const PICKS_UP = 34;

/** Where it is at an instant, how high off the floor, and how it holds itself there. */
type Being = Held &
  Placed<Standing> & {
    offFloor: number;
    /** How the water swings of itself. */
    sloshing: number;
  };

/** Its feet `gone` pixels into a way, `way` radians to the right of where it looks, at `pace` of its walk: one stands while the other is put forward. */
function stepping(gone: number, way: number, pace: number): Stepping {
  const reach = (STRIDE / 2) * Math.min(1, 2.5 * pace);
  const foot = (phase: number): Vec3 => {
    const into = phase - Math.floor(phase);
    const swing = clamp01(2 * into - 1);
    const along = into < 0.5 ? 0.5 - 2 * into : lerp(-0.5, 0.5, smooth(swing));
    const up = Math.sin(Math.PI * swing) * PICKS_UP * Math.min(1, 4 * pace);
    return [reach * along * Math.cos(way), up, reach * along * Math.sin(way)];
  };
  const phase = gone / STRIDE;
  return { right: foot(phase), left: foot(phase + 0.5) };
}

const NO_STEPS: Stepping = { right: [0, 0, 0], left: [0, 0, 0] };

/** `pose` waddling: rocked over whichever foot stands, `pace` as in `stepping`. */
function waddled(
  pose: Stance,
  gone: number,
  pace: number,
  brimful: number,
): Stance {
  const rock = Math.sin((2 * Math.PI * gone) / STRIDE) * Math.min(1, 2 * pace);
  const [bowed, rocked, twisted] = pose.lean;
  const [bow, turn, tilt] = pose.nod;
  const lean = 0.085 - 0.04 * brimful;
  return {
    ...pose,
    lean: [bowed, rocked + lean * rock, twisted + 0.05 * rock],
    nod: [bow, turn, tilt - 0.7 * lean * rock],
  };
}

/** From dark until it stands outside its stall, `t` seconds on, `t` running backwards before dawn: off the paper onto the pan, round, down, and out sideways with its breath held. */
function coming(t: number, { spot, sinceDusk: since }: NightScene): Being {
  const { pan } = MUG_PLACES;
  const turnedBy = smoothstep(27.5, 30.5, t);
  const leaps = ramp(t, 31.4, 32.2);
  const walks = smooth(ramp(t, 33, COMING_TAKES));
  const down = 0.225;
  const gone = walks * (OUTSIDE.u - down);
  const pace = 4 * ramp(t, 33, COMING_TAKES) * (1 - ramp(t, 33, COMING_TAKES));
  const step = gone / PER_PIXEL.out;
  const crouch = Math.max(amid(t, 30.7, 31.5, 0.35), amid(t, 32.1, 32.9, 0.3));
  const settled = smoothstep(14, 24, t);
  const steady = gestured(AS_DRAWN, [settled, idling(since, 0, 0)]);
  const held = amid(t, 26.8, 44.5);
  const pose = gestured(
    steady,
    [amid(t, 23.5, 28, 1), { ...PAW_UP, head: [0, 60, 0], eyes: [0, 0, 1] }],
    [amid(t, 12, 34, 4), { stance: [0, 0, 26] }],
    [crouch, { stance: [-52, 0, 26], ears: [0.6, 0.5, 0] }],
    [held, { ...PAW_UP, puff: [1, 0.78, 1], eyes: [0.2, 0, 0] }],
  );
  const { v, yaw } = OUTSIDE;
  const at = {
    u: lerp(pan.u, down, leaps) + gone,
    v: lerp(spot.at.v, v, turnedBy),
    yaw: turnedBy * yaw,
  };
  const turns = amid(t, 27.5, 30.5, 0.5);
  return {
    at,
    offFloor: lerp(pan.up, 0, leaps) + 0.17 * leaps * (1 - leaps),
    pose: waddled(pose, step + 330 * turnedBy, Math.max(pace, turns) * 0.4, 0),
    // It goes to its left, the handle first.
    steps:
      pace > 0
        ? stepping(step, -Math.PI / 2, pace * 0.5)
        : stepping(330 * turnedBy, 0, turns * 0.12),
    brimful: 0,
    sloshing: 0,
  };
}

/** How full the mug is `into` seconds of `stretch`. */
function fullIn(
  { does, brimful: [before, after] }: Stretch,
  into: number,
): number {
  if (does === 'fill') return ramp(into, FILLING.over, FILLING.shuts + 1.5);
  if (does === 'pour') return 1 - ramp(into, POURS.from, POURS.to);
  if (does === 'drink') {
    const turns = clamp(
      (into - LAPPED_UP.first) / LAPPED_UP.every,
      0,
      LAPPED_UP.count,
    );
    const laps = Math.floor(turns);
    return 1 - (laps + ramp(turns - laps, 0.15, 0.85)) / LAPPED_UP.count;
  }
  return into > 0 ? after : before;
}

/** How wet the cat is at `t` of `night`: soaked as the mug is filled, dry from under the dryer, or in the end by itself. */
function wetAt(night: readonly Stretch[], t: number): number {
  let wet = 0;
  for (const { does, from, to } of night) {
    if (t < from) break;
    if (does === 'fill') {
      const soaked = ramp(t, from + FILLING.over, from + FILLING.over + 3);
      wet = Math.max(wet, soaked) * (1 - ramp(t, from + 200, from + 420));
    }
    if (does === 'dry') wet *= 1 - ramp(t, from + 8, to - 24);
  }
  return wet;
}

/** `pose` with the mug's arm folding in on the way up to a basin, and out again on the way off. */
function folding(
  night: readonly Stretch[],
  { inOrder, from, to }: Stretch,
  pose: Stance,
  t: number,
): Stance {
  const share = smoothstep(from, to, t);
  const [last, next] = [night[inOrder - 1], night[inOrder + 1]];
  const folded =
    next?.does === 'fill' ? share : last?.does === 'fill' ? 1 - share : 0;
  return gestured(pose, [folded, TUCKED]);
}

/** Out in the room, at `t` seconds of `night`. */
function about(night: readonly Stretch[], t: number): Being {
  const stretch = night.findLast(({ from }) => t >= from) ?? night[0];
  if (stretch === undefined) throw new Error('A night with nothing in it');
  const into = t - stretch.from;
  const brimful = fullIn(stretch, into);
  const idle = idling(t, brimful, wetAt(night, t));
  if (stretch.does === 'walk') {
    const { path, from, to } = stretch;
    const { gone, turned, pace, ...at } = strolled(stretch, t);
    const [a, b] = path;
    const goes = Math.hypot(b.u - a.u, b.v - a.v) > 1e-6;
    const way = goes ? Math.atan2(b.v - a.v, b.u - a.u) - at.yaw : 0;
    const step = goes ? gone / PER_PIXEL.out : 160 * turned;
    const strides = goes ? pace : 0.5 * amid(t, from, to, 0.4);
    return {
      at,
      offFloor: 0,
      pose: waddled(folding(night, stretch, idle, t), step, strides, brimful),
      steps: stepping(step, way, goes ? strides : 0.24 * strides),
      brimful,
      sloshing: 0.09 * Math.sin((2 * Math.PI * step) / STRIDE - 0.8) * pace,
    };
  }
  const { does, at, to, from } = stretch;
  const pose = MUG_ACTS[does].pose(idle, into, to - from);
  return { at, offFloor: 0, pose, steps: NO_STEPS, brimful, sloshing: 0 };
}

/** When each part leaves the paper, as shares of the climb. */
const LEAVES: Readonly<Record<Part, readonly [number, number]>> = {
  head: [0.02, 0.5],
  paw: [0.22, 0.62],
  mug: [0.36, 0.84],
  handle: [0.48, 0.93],
  legs: [0.6, 1],
};

/** Where the points of each part of `being` are in the room, those still on the paper flat on it. */
function placing(
  { at, offFloor }: Being,
  { spot, climbedFor, creature }: NightScene,
) {
  const out = climbedFor / creature.climbTakes;
  const turn = heading(at.yaw);
  const stands: Placing = (point) =>
    plus([at.u, offFloor, at.v], turn(times(point, PER_PIXEL.out)));
  const { facing, hungAt } = spot;
  const pinned: Placing = ([x, y, z]) => {
    const right = (z - SHEET_MIDDLE.right) * PER_PIXEL.pinned;
    const off = 0.0012 + 0.0015 * clamp01((x + 400) / 800);
    return [
      spot.at.u + facing.u * off - facing.v * right,
      hungAt + (y - SHEET_MIDDLE.up) * PER_PIXEL.pinned,
      spot.at.v + facing.v * off + facing.u * right,
    ];
  };
  const placeOf =
    (part: Part): Placing =>
    (point) => {
      const [from, to] = LEAVES[part];
      const gone = smoothstep(from, to, out);
      if (gone >= 1) return stands(point);
      const [a, b] = [pinned(point), stands(point)];
      // Out of the wall first, and only then down.
      return [
        lerp(a[0], b[0], gone ** 0.8),
        lerp(a[1], b[1], gone ** 1.5),
        lerp(a[2], b[2], gone),
      ];
    };
  return { stands, placeOf };
}

/** What it is heard doing at `t` seconds of `night`, which fell at second `fell` of the epoch. */
function heardFrom(
  night: readonly Stretch[],
  t: number,
  fell: number,
  source: Vec3,
): RoomSound[] {
  const climbs = [
    ['rustle', 5, 0.5],
    ['pop', 16, 0.5],
    ['mew', 25, 0.5],
    ['thud', 32.2, 0.4],
    ['scrape', 36, 0.2],
  ] as const;
  const done = night.flatMap((stretch) =>
    stretch.does === 'walk'
      ? []
      : MUG_ACTS[stretch.does].sounds.map(
          ([cue, after, loudness]) =>
            [cue, stretch.from + after, loudness] as const,
        ),
  );
  return [...climbs, ...done]
    .filter(([, at]) => t >= at && t < at + 2)
    .map(([cue, at, loudness]) => ({
      cue,
      source,
      loudness,
      // Told to the tenth, so that every frame of it names the same second.
      sinceEpoch: Math.round((fell + at) * 10) / 10,
    }));
}

/**
 * A mug with a cat in it, all night: the green pen drew the mug, which wants to
 * be full and to be drunk from, and the blue one the cat, which has no say in
 * where the legs go, and is held by the ear.
 */
export const catInAMug: CreatureAct = (scene) => {
  const { setting, night, sinceDusk: since, untilDawn: left, epochMs } = scene;
  const { room } = setting;
  const stretches = nightOf(night, since + left);
  const nearest = Math.min(since, left);
  const being =
    nearest < COMING_TAKES ? coming(nearest, scene) : about(stretches, since);
  const { pose, steps, brimful, sloshing } = being;
  const { stands, placeOf } = placing(being, scene);
  const [bowed, rocked] = pose.lean;
  const level = (lean: number, more: number): number =>
    clamp(Math.tan(clamp(lean, -0.6, 0.6)) + more, -0.6, 0.6);
  const slosh = [level(bowed, sloshing / 2), level(rocked, sloshing)] as const;
  const hang = hung(pose);
  const crown = stands(hang([0, 1000, 0]));
  const rim = stands(hang([306, 812, 0]));
  return shown(
    [
      ...bodyOf(room, { pose, steps, brimful, slosh }, placeOf),
      ...splashed(room, stretches, { rim, crown }, since),
    ],
    heardFrom(stretches, since, epochMs / 1000 - since, crown),
  );
};
