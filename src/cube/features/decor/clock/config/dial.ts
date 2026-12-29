import type { Surface } from '@/cube/shared/lib/surface';
import { DAY_HOURS, type Quad, type Vec3 } from '@/cube/entities/world';

import { JET, LAYER, type OnFront, painted, type Tools } from '../../tools';
import type { DialLook } from './looks';

/** The case's radius, or half its side where it is square, in metres, and how far out of the wall it comes. */
const CASE = { round: 0.16, square: 0.152, deep: 0.036 };

/** How far in from the case's edge the dial starts, and how far out of the case it lies. */
const DIAL = { inset: 0.013, proud: 0.002 };

/** How far off the wall the dial's face is, and how far from its middle it is marked. */
const FACE = CASE.deep + DIAL.proud;
const RIM = 0.136;

/** How many hours a dial has. */
const HOURS = 12;

const TURN = 2 * Math.PI;

/** The point `out` metres from the dial's middle towards `angle`, clockwise from its top, and `aside` metres clockwise of it. */
const towards = (angle: number, out: number, aside = 0): OnFront => [
  Math.sin(angle) * out + Math.cos(angle) * aside,
  Math.cos(angle) * out - Math.sin(angle) * aside,
];

/** A mark from `from` to `to` metres off the dial's middle at `share` of its round, `wide` across. */
const radial = (
  tools: Tools,
  share: number,
  [from, to]: readonly [number, number],
  wide: number,
  ink: number,
): Quad[] =>
  painted(
    tools,
    [towards(share * TURN, from), towards(share * TURN, to)],
    [wide, FACE + LAYER],
    'plastic',
    ink,
  );

/** The strokes of a Roman digit, across and up, one tall, and how wide it is set. */
const ROMAN = {
  I: { strokes: [[0, 0, 0, 1]], wide: 0.34 },
  V: {
    strokes: [
      [-0.3, 1, 0, 0],
      [0, 0, 0.3, 1],
    ],
    wide: 0.72,
  },
  X: {
    strokes: [
      [-0.28, 0, 0.28, 1],
      [-0.28, 1, 0.28, 0],
    ],
    wide: 0.72,
  },
} as const;

/** The hours as clocks spell them, from the top round: four is `IIII` on a dial. */
const NUMERALS = 'XII I II III IIII V VI VII VIII IX X XI'
  .split(' ')
  .map((numeral) =>
    Array.from(numeral, (digit) =>
      digit === 'I' ? ROMAN.I : digit === 'V' ? ROMAN.V : ROMAN.X,
    ),
  );

/** How tall a numeral is, how far from the dial's middle its foot is, and how thick its strokes are, in metres. */
const NUMERAL = { tall: 0.03, foot: 0.103, thick: 0.0036 };

function roman(tools: Tools, ink: number): Quad[] {
  const { tall, foot, thick } = NUMERAL;
  return NUMERALS.flatMap((digits, hour) => {
    const angle = (hour / HOURS) * TURN;
    let across = -digits.reduce((sum, { wide }) => sum + wide, 0) / 2;
    return digits.flatMap(({ strokes, wide }) => {
      const middle = across + wide / 2;
      across += wide;
      return strokes.flatMap(([x, y, toX, toY]) =>
        painted(
          tools,
          [
            towards(angle, foot + y * tall, (middle + x) * tall),
            towards(angle, foot + toY * tall, (middle + toX) * tall),
          ],
          [thick, FACE + LAYER],
          'plastic',
          ink,
        ),
      );
    });
  });
}

const evenly = (count: number, mark: (i: number) => Quad[]): Quad[] =>
  Array.from({ length: count }, (_, i) => mark(i)).flat();

/** What is on the dial for each way it may be marked. */
const MARKED: Readonly<
  Record<DialLook['marks'], (tools: Tools, ink: number) => Quad[]>
> = {
  strokes: (tools, ink) =>
    evenly(HOURS, (hour) => {
      const [long, wide] = hour % 3 === 0 ? [0.03, 0.009] : [0.018, 0.005];
      return radial(tools, hour / HOURS, [RIM - long, RIM], wide, ink);
    }),
  minutes: (tools, ink) =>
    evenly(5 * HOURS, (minute) => {
      const [long, wide] = minute % 5 === 0 ? [0.026, 0.008] : [0.009, 0.002];
      return radial(tools, minute / (5 * HOURS), [RIM - long, RIM], wide, ink);
    }),
  quarters: (tools, ink) =>
    evenly(4, (quarter) =>
      radial(tools, quarter / 4, [RIM - 0.034, RIM - 0.004], 0.011, ink),
    ),
  roman,
};

/** The case of a clock with a dial, and the dial as `look` has it marked, about its middle. */
export function dialCase(tools: Tools, look: DialLook): Quad[] {
  const { kind, body, paints, marks } = look;
  const { block, disc } = tools;
  /** A plate of the clock's shape, `deep` out from `z`. */
  const plate = (
    size: number,
    [z, deep]: readonly [number, number],
    [surface, paint]: readonly [Surface, number],
  ): Quad[] =>
    kind === 'round'
      ? disc([0, 0, z], size, deep, surface, paint, { sides: 24 })
      : block([0, -size, z], [2 * size, 2 * size, deep], surface, paint);
  return [
    plate(CASE[kind], [0, CASE.deep], body),
    plate(
      CASE[kind] - DIAL.inset,
      [CASE.deep, DIAL.proud],
      ['plastic', paints.face],
    ),
    MARKED[marks](tools, paints.ink),
    disc([0, 0, FACE], 0.01, 0.026, 'metal', JET),
  ].flat();
}

/** How far a hand reaches past the middle, and off the dial each is, in metres: the hours', the minutes' and the seconds'. */
const TAILS = [0.02, 0.022, 0.036];
const OFF = [0.008, 0.016, 0.022];

/** How far the hand of the seconds reaches, and how thick it is, in metres. */
const SECONDS = [0.13, 0.003] as const;

/** The hands of the dial `dialCase` made, slowest first, `oclock` hours into the day. */
export function dialHands(
  { beam }: Tools,
  { hands, hasSeconds, paints }: DialLook,
  oclock: number,
): Quad[] {
  const { ink, quick } = paints;
  const each = [
    { hand: hands.hours, turns: DAY_HOURS / HOURS, paint: ink },
    { hand: hands.minutes, turns: DAY_HOURS, paint: ink },
    ...(hasSeconds
      ? [{ hand: SECONDS, turns: 60 * DAY_HOURS, paint: quick }]
      : []),
  ];
  return each.flatMap(({ hand: [reach, thick], turns, paint }, i) => {
    const angle = (((oclock / DAY_HOURS) * turns) % 1) * TURN;
    const at = (out: number): Vec3 => [
      ...towards(angle, out),
      FACE + (OFF[i] ?? 0),
    ];
    return beam(at(-(TAILS[i] ?? 0)), at(reach), thick, 'plastic', paint);
  });
}
