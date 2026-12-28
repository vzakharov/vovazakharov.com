import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  DAY_HOURS,
  type HungFlat,
  NIGHT,
  type Quad,
  type Vec3,
} from '@/cube/entities/world';

import type { Tools } from '../../tools';
import { JET, shifted } from './finish';

/** The case's radius, in metres, and how far out of the wall its dial is. */
const CASE = { radius: 0.16, deep: 0.036 };

/** How far from its middle the dial is drawn on, clear of the case's flat sides. */
const RIM = 0.148;

const WHITE = 0xf2_f0_e8;
const NIGHT_BLUE = 0x18_20_44;
const SUN = 0xe8_9a_10;
const MOON = 0xe8_e6_d0;

/** How far off the dial each layer of paint on it lies, clear of depth fighting. */
const LAYER = 0.001;

/** How far round the dial, in radians clockwise from its top, `hour` is: noon at the top, midnight at the bottom. */
const roundTo = (hour: number): number =>
  ((hour - DAY_HOURS / 2) / DAY_HOURS) * 2 * Math.PI;

/** The point `out` metres from the dial's middle towards `angle`, `aside` metres clockwise of it, `z` out of the wall. */
const towards = (angle: number, out: number, z: number, aside = 0): Vec3 => [
  Math.sin(angle) * out + Math.cos(angle) * aside,
  Math.cos(angle) * out - Math.sin(angle) * aside,
  z,
];

/** The dial's night, dark from nightfall to dawn. */
const nightPart = ({ sheet }: Tools): Quad[] =>
  Array.from({ length: NIGHT.hours / 2 }, (_, pair) => {
    const from = NIGHT.falls + 2 * pair;
    const z = CASE.deep + LAYER;
    const rim = (hour: number): Vec3 => towards(roundTo(hour), RIM, z);
    return sheet(
      [[0, 0, z], rim(from + 2), rim(from + 1), rim(from)],
      'plastic',
      NIGHT_BLUE,
    );
  }).flat();

/** A stroke for each hour, longer for every sixth, light where the dial is dark. */
const strokes = ({ sheet }: Tools): Quad[] =>
  Array.from({ length: DAY_HOURS }, (_, hour) => {
    const isSixth = hour % 6 === 0;
    const [long, half] = isSixth ? [0.03, 0.004] : [0.014, 0.002];
    const since = (hour - NIGHT.falls + DAY_HOURS) % DAY_HOURS;
    const isDark = since > 0 && since < NIGHT.hours;
    const at = (out: number, aside: number): Vec3 =>
      towards(roundTo(hour), out, CASE.deep + 2 * LAYER, aside);
    return sheet(
      [
        at(RIM - long, -half),
        at(RIM - long, half),
        at(RIM, half),
        at(RIM, -half),
      ],
      'plastic',
      isDark ? MOON : JET,
    );
  }).flat();

/** The case of a restroom's clock and its dial of a whole day, noon at the top, whose night is dark. */
export const clockCase = (tools: Tools, { hungAt }: HungFlat): Quad[] => {
  const { disc } = tools;
  /** A round spot of paint `up` from the dial's middle. */
  const spot = (
    [aside, up]: readonly [number, number],
    radius: number,
    layer: number,
    paint: number,
  ) =>
    disc([aside, up, CASE.deep], radius, layer * LAYER, 'plastic', paint, {
      sides: 8,
    });
  return shifted(
    [
      disc([0, 0, 0], CASE.radius, CASE.deep, 'plastic', JET, {
        sides: 16,
        lid: WHITE,
      }),
      nightPart(tools),
      strokes(tools),
      spot([0, 0.088], 0.017, 2, SUN),
      // A full moon, and the dark over all of it but a crescent.
      spot([0, -0.088], 0.018, 2, MOON),
      spot([0.009, -0.084], 0.0155, 3, NIGHT_BLUE),
      disc([0, 0, CASE.deep], 0.011, 0.03, 'metal', JET),
    ].flat(),
    [0, hungAt * ROOM_METRES, 0],
  );
};

/** Each hand: how far it reaches and past the middle, how thick it is and how far off the dial, in metres, its turns in a day, and its paint. */
const HANDS = [
  {
    reach: 0.092,
    tail: 0.02,
    thick: 0.011,
    off: 0.008,
    turns: 1,
    paint: 0xd8_4a_12,
  },
  {
    reach: 0.128,
    tail: 0.02,
    thick: 0.007,
    off: 0.017,
    turns: 24,
    paint: 0x8a_90_98,
  },
  {
    reach: 0.138,
    tail: 0.035,
    thick: 0.003,
    off: 0.023,
    turns: 1440,
    paint: 0xd0_18_18,
  },
] as const;

/** The hands of the clock `clockCase` made, `oclock` hours into its day. */
export const clockHands = (
  { beam }: Tools,
  { hungAt }: HungFlat,
  oclock: number,
): Quad[] =>
  shifted(
    HANDS.flatMap(({ reach, tail, thick, off, turns, paint }) => {
      // The hour hand is at the bottom at midnight, the others at the top.
      const turned = (oclock / DAY_HOURS) * turns + (turns === 1 ? 0.5 : 0);
      const angle = (turned % 1) * 2 * Math.PI;
      const z = CASE.deep + off;
      return beam(
        towards(angle, -tail, z),
        towards(angle, reach, z),
        thick,
        'plastic',
        paint,
      );
    }),
    [0, hungAt * ROOM_METRES, 0],
  );
