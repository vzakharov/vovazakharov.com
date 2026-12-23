import type { Seeded } from '@/kernel/shared/typings';

import type { Rendering } from '@/cube/shared/lib/rendering';
import type { Floored } from '@/cube/entities/world';

import { CALLS } from './calls';
import {
  type Dice,
  diceOf,
  rollsUnder,
  type Some,
  span,
  wholeBetween,
} from './chance';
import type { Line } from './line';
import { lineFor, spoken } from './line-for';
import { DIGITS, type Moment } from './script';
import { earpiece, type Paced, inTurn } from './speaker';
import { uttering } from './utter';
import { callerOf, type Voiced, voiceOf } from './voice';

/** What is said on a telephone, line by line, and by whom. */
type Said = Voiced & { lines: Some<Line> };

/** What is heard on it, `pause` being how long nobody speaks between two lines. */
export type Call = Said & Paced;

const TEENS: Some<string> = [
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const TENS = [
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
] as const;

/** `count`, up to 99, in words. */
export function counted(count: number): string {
  const [tens, ones] = [Math.floor(count / 10), count % 10];
  const one = DIGITS[ones] ?? '';
  if (tens === 0) return one;
  if (tens === 1) return TEENS[ones] ?? '';
  const ten = TENS[tens - 2] ?? '';
  return ones === 0 ? ten : `${ten} ${one}`;
}

/** How a call is rolled: the listener's floor, the caller's, and its dice. */
type Calling = Floored & Seeded & { there: number; dice: Dice };

type Kind = (ringing: Calling) => Said;

/** Of ten calls that say something, how many end in a laugh. */
const LAUGHS = 1;

/** `items` in the order the dice put them. */
const shuffled = <T>(items: readonly T[], dice: Dice): T[] =>
  items
    .map((item, at) => ({ item, rank: dice(`rank/${at}`) }))
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ item }) => item);

/** One to three lines off one of the catalogue's lists, the longer lists more often. */
const said: Kind = ({ n, there, seed, dice }) => {
  const lists = CALLS.filter(({ heardFrom = 1 }) => n >= heardFrom);
  let left =
    dice('list') * lists.reduce((sum, { lines }) => sum + lines.length, 0);
  const { who, lines } =
    lists.find((list) => (left -= list.lines.length) < 0) ?? CALLS[0];
  const numbers: Record<string, number> = {
    here: n,
    // Over the first floor there is only the way in.
    above: Math.max(1, n - 1),
    below: n + 1,
    there,
    count: wholeBetween(2, 99, dice('count')),
  };
  const line = (text: string): Line =>
    spoken(
      text.replaceAll(/{(\w+)}/g, (_, slot: string) =>
        counted(numbers[slot] ?? 0),
      ),
      there,
    );
  const [first = lines[0], ...others] = shuffled(lines, dice);
  const more = wholeBetween(0, 2, dice('more'));
  const laughs = 10 * dice('laughs') < LAUGHS;
  return {
    lines: [
      line(first),
      ...others.slice(0, more).map((text) => line(text)),
      ...(laughs ? [lineFor('laugh', there, seed)] : []),
    ],
    voice: callerOf(there, seed, who),
  };
};

/** Two lines of `moment`, one after another; the same one twice where `again`. */
const twice = (
  moment: Moment,
  { there, seed }: Calling,
  again = false,
): Said['lines'] => [
  lineFor(moment, there, seed),
  lineFor(moment, there, again ? seed : seed + 1),
];

const laughter: Kind = (ringing) => ({
  lines: twice('laugh', ringing),
  voice: callerOf(ringing.there, ringing.seed),
});

const numbers: Kind = (ringing) => ({
  lines: twice('numbers', ringing, true),
  voice: callerOf(ringing.there, ringing.seed),
});

const lullaby: Kind = (ringing) => ({
  lines: twice('lullaby', ringing),
  voice: callerOf(
    ringing.there,
    ringing.seed,
    ringing.dice('sings') < 0.5 ? 'child' : 'woman',
  ),
});

const announcement: Kind = ({ n, seed }) => ({
  lines: [lineFor('announcement', n, seed)],
  voice: voiceOf('building', n),
});

/** The listener's own voice, at the other end. */
const oneself: Kind = ({ n, seed }) => ({
  lines: [lineFor('wonder', n, seed), lineFor('first-shrink', n, seed)],
  voice: voiceOf('visitor', n),
});

/** Every kind of call, and how many in a hundred are one. */
const KINDS = [
  [68, said],
  [8, numbers],
  [6, laughter],
  [8, lullaby],
  [5, announcement],
  [5, oneself],
] as const;

/**
 * The call a telephone answered on floor `n` has for whoever answers it,
 * rolled from `seed`. It comes from any floor down to `n`, the first ones
 * most, so that deep down there is still English to be heard on the line.
 */
export function callFor(n: number, seed: number): Call {
  const dice = rollsUnder(diceOf(seed), 'call');
  const there = wholeBetween(1, n, dice('from') ** 3);
  let left = 100 * dice('kind');
  const [, kind] = KINDS.find(([share]) => (left -= share) < 0) ?? KINDS[0];
  return {
    ...kind({ n, there, seed, dice }),
    pause: span(0.5, 1.5, dice('pause')),
  };
}

/** `call` as the ear against the telephone hears it. */
export function calling(
  { lines, pause, voice }: Call,
  rate: number,
): Rendering {
  return earpiece(
    inTurn(
      lines.map((line) => uttering(line, voice, rate)),
      { rate, pause },
    ),
  );
}
