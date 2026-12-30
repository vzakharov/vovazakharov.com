import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import {
  blended,
  cross,
  forward,
  type Heading,
  type Located,
  plus,
  type Quad,
  type Room,
  SHEET_SIZE,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  about,
  bar,
  block,
  distance,
  facing,
  heading,
  inLane,
  type Made,
  nearest,
  onSide,
  openSides,
  type Side,
  SIDE_FRAMES,
  sideAt,
  SIDES,
  spot,
  type Turn,
  turned,
  yawTo,
} from '../../solid';
import {
  type Act,
  type Chanced,
  pick,
  shown,
  sounding,
  type Staging,
} from '../../staging';

const BALL_PAINTS = [0xc0_28_1e, 0xd9_a4_1c, 0x1e_5a_b4, 0xe8_e4_d8] as const;

/** A ball's radius in room sides: a football on its own floor. */
const BALL = 0.022;

const EIGHTH = Math.PI / 4;

/** Three cubes inside one sphere, each turned its own way: a ball of boxes. */
function ballAt(
  room: Room,
  centre: Vec3,
  radius: number,
  spin: Turn,
  made: Made,
): Quad[] {
  const side = (2 * radius) / Math.sqrt(3);
  const size: Vec3 = [side, side, side];
  return [
    spin,
    turned(about([1, 0, 0], EIGHTH), about(UP, EIGHTH), spin),
    turned(about([0, 0, 1], EIGHTH), about([1, 0, 0], EIGHTH), spin),
  ].flatMap((turn) => block(room, centre, size, turn, made));
}

/** The side a thing crossing the room starts from: an open way through first. */
function crossingFrom({ setting, chance }: Staging): Side {
  const ways = (side: Side) =>
    Number(!setting.closed[side]) + Number(!setting.closed[facing(side)]);
  const most = Math.max(...SIDES.map((side) => ways(side)));
  const best = SIDES.filter((side) => ways(side) === most);
  return sideAt(best, chance('side')) ?? 0;
}

/**
 * A ball rolling through, side to side: on out of an open side, or into a
 * wall, off it a little and to rest.
 */
export const ball: Act = (staging) => {
  const { setting, age, lastsFor, chance } = staging;
  const from = crossingFrom(staging);
  const to = facing(from);
  const along = inLane(chance('spot'));
  const begins = nearest(setting, from, along, BALL);
  const start = spot(from, along, BALL, begins);
  // Facing sides run opposite ways.
  const ends = nearest(setting, to, 1 - along, BALL);
  const run = 1 - begins - ends;
  const stopped = ends > BALL;
  const arrives = 0.7 * lastsFor;
  const rebound =
    0.12 * Math.sin(Math.PI * ramp(age, arrives, lastsFor)) * (stopped ? 1 : 0);
  const rolled =
    run * (stopped ? ramp(age, 0, arrives) - rebound : age / lastsFor);
  const { into } = SIDE_FRAMES[from];
  return shown(
    ballAt(
      setting.room,
      plus(start, times(into, rolled)),
      BALL,
      about(cross(UP, into), rolled / BALL),
      { stuff: 'rubber', tint: pick(BALL_PAINTS, chance('paint')) },
    ),
    stopped
      ? sounding(staging, 'thud', plus(start, times(into, run)), 0.35, [
          arrives,
          0.4,
        ])
      : [],
  );
};

const GUSTS = 3;
/** How long a gust and the lull after it take, in seconds. */
const GUST = 4;

/** Where a sheet of paper is `age` seconds after the first gust took it, and the way its length runs. */
export function sheetAt({ chance }: Chanced, age: number): Located & Heading {
  const gust = Math.min(age / GUST, GUSTS);
  const blown = smooth((gust % 1) * 2.2);
  const slid = (Math.floor(gust) + blown) / GUSTS;
  const from: Vec3 = [inLane(chance('u')), 0, 0.2 + 0.6 * chance('v')];
  const to: Vec3 = [inLane(chance('spot')), 0, 0.2 + 0.6 * chance('way')];
  const lift = 0.002 + 0.008 * Math.sin(Math.PI * blown);
  return {
    at: plus(blended(from, to, slid), times(UP, lift)),
    yaw: 2 * Math.PI * chance('yaw') + 2.5 * slid,
  };
}

/** A sheet of paper sliding over the floor, a gust at a time, and then lying there. */
export const paper: Act = (staging) => {
  const { setting, age } = staging;
  const { at, yaw } = sheetAt(staging, age);
  const { long, thick, wide } = SHEET_SIZE;
  return shown(
    block(setting.room, at, [long, thick, wide], heading(yaw), {
      stuff: 'paper',
    }),
    Array.from({ length: GUSTS }, (_, index) =>
      sounding(staging, 'rustle', at, 0.2, [index * GUST, 1.2]),
    ).flat(),
  );
};

const CAT_PAINTS = [0x0c_0c_0e, 0xb0_5a_1c, 0x5a_5a_5e, 0xd8_d4_cc] as const;

/** A cat's pace in room sides a second: a walk of a metre a second. */
const CAT_PACE = 0.2;
/** How far in from a side a cat keeps its middle: its own length and a bit. */
const CAT_CLEAR = 0.07;
const SETTLING = 0.6;
/** How far over the floor a leg's foot is, so a leg swung keeps its corners above it. */
const PAW = 0.003;

/** How a cat is at an instant: where, which way, how far sat, how far walked. */
type CatPose = Located & { facingYaw: number; sat: number; trod: number };

function catAt(
  room: Room,
  { at, facingYaw: yaw, sat, trod: walked }: CatPose,
  look: number,
  made: Made,
): Quad[] {
  const ahead = forward(yaw);
  const right = forward(yaw + Math.PI / 2);
  const rear = plus(
    plus(at, times(ahead, lerp(-0.035, -0.018, sat))),
    times(UP, lerp(0.04, 0.022, sat)),
  );
  const chest = plus(
    plus(at, times(ahead, lerp(0.035, 0.015, sat))),
    times(UP, lerp(0.04, 0.062, sat)),
  );
  const turn = heading(yaw + look * sat);
  const skull = plus(chest, plus(times(ahead, 0.012), times(UP, 0.018)));
  const ears = [-1, 1].flatMap((side) =>
    block(
      room,
      plus(skull, turn([0, 0.016, side * 0.009])),
      [0.006, 0.01, 0.006],
      turn,
      made,
    ),
  );
  const stride = 0.012 * (1 - sat) * Math.sin(walked * 90);
  const legs = [chest, rear].flatMap((joint, pair) =>
    [-1, 1].flatMap((side) => {
      const top = plus(joint, times(right, side * 0.01));
      const swing = stride * side * (pair === 0 ? 1 : -1);
      const foot: Vec3 = [
        top[0] + ahead[0] * swing,
        PAW,
        top[2] + ahead[2] * swing,
      ];
      return bar(room, [foot, top], [0.008, 0.008], right, made);
    }),
  );
  const sway = 0.012 * Math.sin(walked * 40);
  const tip = blended(
    plus(
      rear,
      plus(plus(times(ahead, -0.02), times(UP, 0.05)), times(right, sway)),
    ),
    [
      rear[0] - ahead[0] * 0.05 + right[0] * 0.02,
      0.006,
      rear[2] - ahead[2] * 0.05 + right[2] * 0.02,
    ],
    sat,
  );
  return [
    ...bar(room, [rear, chest], [0.03, 0.03], right, made),
    ...block(room, skull, [0.026, 0.024, 0.028], turn, made),
    ...ears,
    ...legs,
    ...bar(room, [rear, tip], [0.007, 0.007], right, made),
  ];
}

/** Where a cat comes in or leaves by: an open side's middle where there is one. */
function catDoor(staging: Staging, draw: 'side' | 'way'): Vec3 {
  const { setting, chance } = staging;
  const side =
    sideAt(openSides(setting), chance(draw)) ?? pick(SIDES, chance(draw));
  return onSide(setting, side, inLane(chance(draw, 1)), 0, CAT_CLEAR);
}

/**
 * A cat coming in, sitting a while in the middle of the room looking at
 * something that is not the visitor, and going out.
 */
export const cat: Act = (staging) => {
  const { setting, age, lastsFor, chance } = staging;
  const enters = catDoor(staging, 'side');
  const leaves = catDoor(staging, 'way');
  const seat: Vec3 = [inLane(chance('u')), 0, inLane(chance('v'))];
  const comes = distance(enters, seat) / CAT_PACE;
  const goes = lastsFor - distance(seat, leaves) / CAT_PACE;
  const inward = yawTo(enters, seat);
  const outward = yawTo(seat, leaves);
  const sat =
    smooth(ramp(age, comes, comes + SETTLING)) *
    (1 - smooth(ramp(age, goes - 2 * SETTLING, goes - SETTLING)));
  const pose: CatPose =
    age < comes
      ? {
          at: blended(enters, seat, age / comes),
          facingYaw: inward,
          sat: 0,
          trod: age * CAT_PACE,
        }
      : age < goes
        ? {
            at: seat,
            facingYaw: lerp(
              inward,
              outward,
              smooth(ramp(age, goes - SETTLING, goes)),
            ),
            sat,
            trod: 0,
          }
        : {
            at: blended(seat, leaves, ramp(age, goes, lastsFor)),
            facingYaw: outward,
            sat: 0,
            trod: (age - goes) * CAT_PACE,
          };
  return shown(
    catAt(setting.room, pose, 2.4 * (chance('head') - 0.5), {
      stuff: 'fabric',
      tint: pick(CAT_PAINTS, chance('paint')),
    }),
    chance('hold') < 0.4
      ? sounding(staging, 'mew', seat, 0.3, [comes + 2, 0.7])
      : [],
  );
};
