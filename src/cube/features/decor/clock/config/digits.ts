import { colourBetween, hex, toHex } from '@/cube/shared/lib/colour';
import type { Quad } from '@/cube/entities/world';

import { JET, LAYER, type OnFront, painted, type Tools } from '../../tools';
import type { DigitalLook } from './looks';

/** The case, and the dark window in it, in metres. */
const CASE = [0.36, 0.15, 0.05] as const;
const WINDOW = [0.32, 0.112] as const;

/** A digit, in metres, and how far from the clock's middle that of each place is. */
const DIGIT = { wide: 0.04, tall: 0.074, thick: 0.0095 };
const PLACES = [-0.112, -0.05, 0.05, 0.112];

/** How far over and under the middle each dot between the hours and the minutes is, and how big, in metres. */
const DOT = { off: 0.016, size: 0.01 };

/** The window's paint, and how much of its light a segment that is off still shows. */
const DARK = 0x05_05_06;
const OFF = 0.07;

/** The seven segments of a digit by the letters they go by, each from and to where, across and up it. */
const SEGMENTS = [
  ['a', [0, 1], [1, 1]],
  ['b', [1, 1], [1, 0.5]],
  ['c', [1, 0.5], [1, 0]],
  ['d', [0, 0], [1, 0]],
  ['e', [0, 0], [0, 0.5]],
  ['f', [0, 0.5], [0, 1]],
  ['g', [0, 0.5], [1, 0.5]],
] as const;

/** Which of them each digit is, from 0 on. */
const LIT_IN = [
  'abcdef',
  'bc',
  'abged',
  'abgcd',
  'fgbc',
  'afgcd',
  'afgedc',
  'abc',
  'abcdefg',
  'abcdfg',
] as const;

/** The point `by` metres on from `from` towards `to`. */
function onFrom([x, y]: OnFront, [toX, toY]: OnFront, by: number): OnFront {
  const share = by / Math.hypot(toX - x, toY - y);
  return [x + (toX - x) * share, y + (toY - y) * share];
}

/** The segments `letters` name of the digit about `middle`, each short of its neighbours, `layers` off the case. */
function digitOf(
  tools: Tools,
  letters: string,
  [middle, layers]: readonly [number, number],
  surface: 'plastic' | 'screen',
  paint: number,
): Quad[] {
  const { wide, tall, thick } = DIGIT;
  const at = ([across, up]: OnFront): OnFront => [
    middle + (across - 0.5) * wide,
    (up - 0.5) * tall,
  ];
  return SEGMENTS.filter(([letter]) => letters.includes(letter)).flatMap(
    ([, from, to]) => {
      const [a, b] = [at(from), at(to)];
      const short = 0.55 * thick;
      return painted(
        tools,
        [onFrom(a, b, short), onFrom(b, a, short)],
        [thick, CASE[2] + layers * LAYER],
        surface,
        paint,
      );
    },
  );
}

/** The case of a digital clock, its window and all of it that never changes, about its middle. */
export function digitalCase(tools: Tools, { light }: DigitalLook): Quad[] {
  const { block, panel } = tools;
  const [wide, tall, deep] = CASE;
  const [across, up] = WINDOW;
  const { off, size } = DOT;
  const dim = toHex(colourBetween(hex(DARK), hex(light), OFF));
  return [
    block([0, -tall / 2, 0], [wide, tall, deep], 'plastic', JET),
    panel(
      [-across / 2, -up / 2, deep + LAYER],
      [across, 0, 0],
      [0, up, 0],
      'plastic',
      DARK,
    ),
    PLACES.flatMap((middle) =>
      digitOf(tools, 'abcdefg', [middle, 2], 'plastic', dim),
    ),
    [-off, off].flatMap((y) =>
      panel(
        [-size / 2, y - size / 2, deep + 3 * LAYER],
        [size, 0, 0],
        [0, size, 0],
        'screen',
        light,
      ),
    ),
  ].flat();
}

/** The digits of the clock `digitalCase` made, `oclock` hours into the day: the hours out of twenty-four, and the minutes. */
export function digitalDigits(
  tools: Tools,
  { light }: DigitalLook,
  oclock: number,
): Quad[] {
  const minutes = Math.floor(oclock * 60);
  const [hour, minute] = [Math.floor(minutes / 60), minutes % 60];
  const digits = [hour / 10, hour % 10, minute / 10, minute % 10];
  return digits.flatMap((digit, place) => {
    const [letters, middle] = [LIT_IN[Math.floor(digit)], PLACES[place]];
    if (letters === undefined || middle === undefined)
      throw new Error(`No clock says ${String(oclock)}`);
    return digitOf(tools, letters, [middle, 3], 'screen', light);
  });
}
