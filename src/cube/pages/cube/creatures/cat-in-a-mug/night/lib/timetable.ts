import { isOneOf } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Creature, Stay } from '@/cube/features/creatures';

import type { During } from '../../../scene';
import { type Deed, type Doing, type Filled, fullIn, TAKES } from './doings';

/** Seconds between two things it does, and before the first and after the last in a room: what the way there and out again is walked in. */
const WALKS = 28;

/** How much longer than it has to a nap may be, in seconds. */
const OVERSLEEPS = 40;

/** What it does in one of its stays, by when, and how full it comes there. */
export type Planned = Filled & During & { deeds: readonly Deed[] };

const IDLES = ['nap', 'escape', 'peek'] as const;
type Idle = (typeof IDLES)[number];

const isIdle = isOneOf(IDLES);

const Rolls = roll.over(
  roll.key({ night: roll.int }),
  roll.struct({
    /** What it is like about the mugful it draws for the `nth` time. */
    mugful: roll.over(
      roll.key({ nth: roll.int }),
      roll.struct({
        asks: roll.pick(3),
        knocks: roll.uniform(0, 1),
        pours: roll.uniform(0, 1),
      }),
    ),
    idle: roll.over(roll.key({ nth: roll.int }), roll.uniform(0, 1)),
  }),
);

const rollsFor = (night: number) =>
  rollWith(Rolls, (path) =>
    pathHash('0')(`cube/creatures/cat-in-a-mug/${path}`),
  ).at({ night });
type Rolled = ReturnType<typeof rollsFor>;

/** What it has behind it, by which it settles what is next. */
type Mind = {
  isFull: boolean;
  /** The mugfuls it has drawn, and how often it has asked somebody to drink the last one. */
  mugfuls: number;
  asked: number;
  deeds: number;
  last: Doing | null;
  idled: Idle | null;
};

const FRESH: Mind = {
  isFull: false,
  mugfuls: 0,
  asked: 0,
  deeds: 0,
  last: null,
  idled: null,
};

/** `mind` once it has done `does`. */
const once = (mind: Mind, does: Doing): Mind => ({
  isFull: fullIn(does, Infinity, mind.isFull ? 1 : 0) > 0.5,
  mugfuls: mind.mugfuls + (does === 'fill' ? 1 : 0),
  asked:
    does === 'fill'
      ? 0
      : mind.asked + (does === 'knock' || does === 'offer' ? 1 : 0),
  deeds: mind.deeds + 1,
  last: does,
  idled: isIdle(does) ? does : mind.idled,
});

/** A room as a timetable knows it: whether there is water, and whether the night ends there. */
type Around = { hasWater: boolean; endsHere: boolean };

/** Everything it might do next, what it would like most first. */
function wishes(mind: Mind, { hasWater }: Around, rolled: Rolled): Doing[] {
  const { isFull, mugfuls, asked, deeds, last, idled } = mind;
  if (isFull) {
    const { asks, knocks, pours } = rolled.mugful.at({ nth: mugfuls });
    const asking: Doing[] =
      (asked % 2 === 0) === knocks < 0.5
        ? ['knock', 'offer']
        : ['offer', 'knock'];
    const ends: Doing[] = hasWater ? ['pour', 'drink'] : ['drink'];
    if (pours > 0.7) ends.reverse();
    return asked <= asks ? [...asking, ...ends] : [...ends, ...asking];
  }
  const others = IDLES.filter((idle) => idle !== idled);
  const first = Math.floor(rolled.idle.at({ nth: deeds }) * others.length);
  const idles = [...others.slice(first), ...others.slice(0, first)];
  if (last === 'pour') return ['dry', ...idles];
  const isRested = last === null || isIdle(last);
  return hasWater && isRested ? ['fill', ...idles] : idles;
}

/** What it does in a room it has `lasts` seconds of, coming there with such a `mind`, and the one it goes with. */
function doneIn(
  mind: Mind,
  lasts: number,
  around: Around,
  rolled: Rolled,
): { does: Doing[]; next: Mind } {
  const does: Doing[] = [];
  let next = mind;
  let left = lasts - WALKS;
  for (;;) {
    const now = next;
    const spare = left;
    const chosen = wishes(now, around, rolled).find((doing) => {
      // Not a drop of it goes back onto the paper.
      const isKept = around.endsHere && once(now, doing).isFull;
      const takes = WALKS + TAKES[doing] + (isKept ? WALKS + TAKES.pour : 0);
      return takes <= spare;
    });
    if (chosen === undefined) return { does, next };
    does.push(chosen);
    left -= WALKS + TAKES[chosen];
    next = once(now, chosen);
  }
}

/** `does` between seconds `from` and `to`, whatever is left of them slept through or walked slower, the first of them the night's `inOrder`th. */
function spread(
  does: readonly Doing[],
  from: number,
  to: number,
  inOrder: number,
): Deed[] {
  const least = does.reduce((sum, doing) => sum + TAKES[doing], 0);
  const naps = does.filter((doing) => doing === 'nap').length;
  const spare = to - from - least - WALKS * (does.length + 1);
  const oversleeps = naps === 0 ? 0 : Math.min(OVERSLEEPS, spare / naps);
  const walks = (to - from - least - naps * oversleeps) / (does.length + 1);
  let now = from;
  return does.map((doing, nth) => {
    const begins = now + walks;
    now = begins + TAKES[doing] + (doing === 'nap' ? oversleeps : 0);
    return { does: doing, from: begins, to: now, inOrder: inOrder + nth };
  });
}

/**
 * Everything the cat and its mug do on `night`, stay by stay, but climb out and
 * in: drawing water in a restroom, looking for somebody to drink it, and what
 * comes of that. In a room it only crosses it does nothing.
 */
export function timetableOf(
  night: number,
  stays: readonly Stay[],
  { climbTakes }: Creature,
): Planned[] {
  const rolled = rollsFor(night);
  let mind = FRESH;
  return stays.map((stay, nth) => {
    const { from, to, enters, leaves, isErrand, isRestroom } = stay;
    const brimful = mind.isFull ? 1 : 0;
    if (!isErrand) return { during: stay, brimful, deeds: [] };
    const begins = from + (enters === null ? climbTakes : 0);
    const ends = to - (leaves === null ? climbTakes : 0);
    const { deeds: before } = mind;
    const { does, next } = doneIn(
      mind,
      ends - begins,
      { hasWater: isRestroom, endsHere: nth === stays.length - 1 },
      rolled,
    );
    mind = next;
    return { during: stay, brimful, deeds: spread(does, begins, ends, before) };
  });
}
