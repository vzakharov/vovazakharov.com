import { pick } from '@/kernel/shared/lib/collections';

import { clamp01, lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Vec3 } from '@/cube/entities/world';
import { CLIMBS } from '@/cube/features/creatures';
import type { PinSpot } from '@/cube/features/decor';
import { NOTHING, shown } from '@/cube/features/happenings';

import type { CreatureAct } from '../../scene';
import { bodyQuads, FULL_SIZE, SHEET_FOOT } from './body';
import { FEET_PIXEL, feetQuads } from './feet';
import {
  chase,
  floorOf,
  lesson,
  LOUD,
  type Number,
  type Shown,
  sulk,
  type Timed,
  TO_DOOR,
} from './numbers';
import { asOne, title, titleWritten } from './once';
import { mirrors, overhead, shutIn } from './places';
import {
  type Body,
  bodyBetween,
  bodyOn,
  type Feet,
  feetBetween,
  feetOn,
  moved,
} from './pose';
import {
  dancing,
  diceOf,
  landed,
  RINGS_FOR,
  type Struck,
  walking,
} from './steps';
import { titleQuads } from './title';

/** Seconds a number takes, about, and of those the walk to where it starts. */
const NUMBER = 92;
const WALK = 6;

const Draws = roll.struct({
  /** Which of what is left of a round is next. */
  next: roll.over(
    roll.key({ night: roll.int, nth: roll.int }),
    roll.uniform(0, 1),
  ),
  blink: roll.over(roll.key({ nth: roll.int }), roll.uniform(0.2, 0.8)),
});
const word = pathHash('0');
const draws = rollWith(Draws, (path) =>
  word(`cube/creatures/dancing-one/night/${path}`),
);

/** What fills a night, each once before any is done again. */
const REPERTOIRE: readonly Number[] = [
  lesson,
  shutIn,
  overhead,
  chase,
  mirrors,
  sulk,
];

/** What comes right before a stretch of numbers and right after it. */
type Neighbours = { after: Number; before: Number };

/** `count` numbers for a night: rounds of the repertoire, none twice running, `after` and `before` counted in. */
function filled(
  night: number,
  count: number,
  { after, before }: Neighbours,
): Number[] {
  const out: Number[] = [];
  let left = [...REPERTOIRE];
  while (out.length < count) {
    const last = out.at(-1) ?? after;
    const isFit = (number: Number) =>
      number !== last && (out.length < count - 1 || number !== before);
    const fit = left.filter((number) => isFit(number));
    // What is left of the round will not do, so another begins.
    if (fit.length === 0) left = [...REPERTOIRE];
    const from = fit.length > 0 ? fit : left.filter((number) => isFit(number));
    const at = draws.next.at({ night, nth: out.length }) * from.length;
    const next = from[Math.floor(at)] ?? lesson;
    left = left.filter((number) => number !== next);
    out.push(next);
  }
  return out;
}

/** Added to a night's index, the rolls of its second part. */
const OTHER_ROLLS = 1_000_000;

/**
 * The numbers of a night of `count` of them: it signs the floor first and rubs
 * that out last, and once, late, after it has sulked, the feet get in under it.
 */
export function programme(night: number, count: number): Number[] {
  if (count < 3) return Array.from({ length: count }, () => title);
  const rest = count - 2;
  if (rest < 5) {
    return [
      title,
      ...filled(night, rest, { after: title, before: title }),
      title,
    ];
  }
  const once = Math.round(rest * 0.62);
  return [
    title,
    ...filled(night, once - 2, { after: title, before: sulk }),
    sulk,
    asOne,
    overhead,
    ...filled(night + OTHER_ROLLS, rest - once - 1, {
      after: overhead,
      before: title,
    }),
    title,
  ];
}

/** Where both are at nightfall and at dawn, before the stall its sheet hangs in. */
export const homeBy = ({ at }: PinSpot): Shown => ({
  body: bodyOn({ ...pick(at, 'u'), v: 0.5, yaw: TO_DOOR }),
  feet: feetOn({ u: at.u - 0.17, v: 0.4, yaw: TO_DOOR }),
  struck: [],
});

/** The way from one number's last to the next one's first, `t` seconds into it. */
function between(from: Shown, to: Shown, t: number): Shown {
  const share = smooth(t / WALK);
  const far = Math.hypot(to.feet.u - from.feet.u, to.feet.v - from.feet.v);
  const isGoing = far > 0.04;
  const steps = (beat: number) => (isGoing ? walking(beat) : null);
  const feet = moved(
    feetBetween(from.feet, to.feet, share),
    dancing(steps, t, share * (1 - share) * 4),
  );
  // It has no feet to walk on: it goes along on its hems, one and then the other.
  const swept = Math.sin(t * 5) * share * (1 - share) * 4;
  const body = moved(bodyBetween(from.body, to.body, share), {
    leftAhead: 40 * swept,
    rightAhead: -40 * swept,
  });
  return {
    body: { ...body, lean: body.lean + 0.04 * swept },
    feet,
    struck: landed(steps, t, {
      cue: 'knock',
      loudness: LOUD * 0.7,
      source: floorOf(feet),
    }),
  };
}

type Played = Shown & { written: number };

/** What is going on `t` seconds after it was wholly out, in a night with `lasts` of those. */
export function played(
  { sec: t, outOf: lasts }: Timed,
  night: number,
  home: Shown,
): Played {
  const count = Math.max(1, Math.round(lasts / NUMBER));
  const long = lasts / count;
  const numbers = programme(night, count);
  const nth = Math.max(0, Math.min(count - 1, Math.floor(t / long)));
  const takes = long - WALK;
  const at = (which: number, seconds: number): Shown => {
    const number = numbers[which];
    if (number === undefined) return home;
    // The last is the first gone through backwards.
    const isLast = which === count - 1 && which > 0;
    const shownThen = number({
      sec: isLast ? takes - seconds : seconds,
      outOf: takes,
      throws: diceOf(night, which),
      nightSpent: which / count,
    });
    return isLast ? { ...shownThen, struck: [] } : shownThen;
  };
  const into = t - nth * long;
  const now =
    into < WALK
      ? between(at(nth - 1, takes), at(nth, 0), into)
      : at(nth, into - WALK);
  const since = nth * long + (into < WALK ? 0 : WALK);
  // The walk home is what is left once the last of the title is rubbed out.
  const goesHome =
    nth === count - 1 ? smooth(ramp(into, long - WALK, long)) : 0;
  const written =
    count > 1 && nth === count - 1
      ? titleWritten(takes - Math.max(0, into - WALK), takes)
      : nth > 0
        ? 1
        : titleWritten(into - WALK, takes);
  return {
    body: bodyBetween(now.body, home.body, goesHome),
    feet: feetBetween(now.feet, home.feet, goesHome),
    struck: now.struck.map((stroke) => ({
      ...stroke,
      landsAt: stroke.landsAt + since,
    })),
    written,
  };
}

/** Where the sheet's lower edge is at each share of the way out, over the pan and through the door of the stall, and how big what is on it is. */
function climbing(
  { at, facing, hungAt }: PinSpot,
  share: number,
  high: number,
) {
  const ways: ReadonlyArray<
    readonly [share: number, out: number, up: number, size: number]
  > = [
    [0, 0.004, hungAt - 0.03, 0.117],
    [0.12, 0.05, hungAt - 0.05, 0.17],
    [0.34, 0.2, 0.11 + high, 0.36],
    [0.5, 0.3, 0.02 + high, 0.48],
    [0.68, 0.39, 0, 0.66],
    [1, 0.488, 0, 1],
  ];
  const next = Math.max(
    1,
    ways.findIndex(([until]) => until >= share),
  );
  const [a, b] = [ways[next - 1] ?? ways[0], ways[next] ?? ways[0]];
  if (a === undefined || b === undefined) throw new Error('No way out');
  const into = clamp01((share - a[0]) / (b[0] - a[0]));
  const [out, up, size] = [
    lerp(a[1], b[1], into),
    lerp(a[2], b[2], into),
    lerp(a[3], b[3], into),
  ];
  return { u: at.u + facing.u * out, v: at.v + facing.v * out, up, size };
}

/** A blink every so often, by the second since the night fell: 1 with its eyes shut. */
function blinking(since: number): number {
  const nth = Math.floor(since / 4);
  const off = Math.abs(since - 4 * (nth + draws.blink.at({ nth })));
  return clamp01(1.6 - off / 0.08);
}

/**
 * The Dancing One: one who cannot, its feet having been drawn over its head for
 * want of paper under it, and the feet, who can.
 */
export const dancingOne: CreatureAct = ({
  creature: { climbTakes },
  climbedFor,
  setting: { room },
  spot,
  night,
  sinceDusk: since,
  untilDawn: left,
  epochMs,
}) => {
  if (climbedFor <= 0) return NOTHING;
  const out = climbedFor / climbTakes;
  const home = homeBy(spot);
  const lasts = since + left - 2 * climbTakes;
  const t = Math.min(lasts, Math.max(0, since - climbTakes));
  const { body, feet, struck, written } =
    out < 1
      ? { ...home, written: 0 }
      : played({ sec: t, outOf: lasts }, night, home);

  const bodyOut = ramp(out, 0.12, 1);
  const feetOut = ramp(out, 0, 0.7);
  const from = climbing(spot, bodyOut, 0.02);
  const first = climbing(spot, feetOut, 0);
  const skips = Math.abs(Math.sin(feetOut * 26)) * Math.sin(Math.PI * feetOut);
  const swept = 60 * Math.sin(bodyOut * 40) * Math.sin(Math.PI * bodyOut);
  const stood: Body =
    out < 1
      ? {
          ...body,
          ...pick(from, 'u', 'v', 'up'),
          rightSleeve: lerp(0, body.rightSleeve, smooth(ramp(bodyOut, 0.7, 1))),
          // Through the stall it holds its sleeves in before it.
          reach:
            1.1 *
            smooth(ramp(bodyOut, 0.08, 0.3)) *
            (1 - smooth(ramp(bodyOut, 0.72, 0.95))),
          leftAhead: swept,
          rightAhead: -swept,
        }
      : body;
  const aside = smooth(ramp(feetOut, 0.7, 1));
  // On the sheet they are over its head, and its lower edge is not theirs.
  const over = (1160 / SHEET_FOOT) * 0.06 * (1 - ramp(feetOut, 0.08, 0.3));
  const run: Feet =
    out < 1
      ? moved(
          {
            ...feet,
            u: lerp(first.u, feet.u, aside),
            v: lerp(first.v, feet.v, aside),
            up: first.up + over + 0.02 * skips,
          },
          { leftUp: 40 * skips, rightAside: 30 * skips },
        )
      : feet;
  const quads = [
    ...titleQuads(room, written),
    ...bodyQuads(
      room,
      stood,
      out < 1
        ? {
            pixel: FULL_SIZE.pixel * from.size,
            standsOut: lerp(0.04, 1, ramp(bodyOut, 0, 0.3)),
          }
        : FULL_SIZE,
      out < 1 ? 0 : blinking(since),
    ),
    ...feetQuads(room, run, FEET_PIXEL * (out < 1 ? first.size : 1)),
  ];
  // By the clock everybody has, to the hundredth, so that each is one sound on every frame.
  const wholly = epochMs / 1000 - since + climbTakes;
  const sounds = struck.flatMap(
    ({ landsAt: at, cue, loudness, source }: Struck) =>
      t >= at && t < at + RINGS_FOR
        ? [
            {
              cue,
              loudness: Math.min(1, loudness),
              source: [...source] as Vec3,
              sinceEpoch: Math.round((wholly + at) * 100) / 100,
            },
          ]
        : [],
  );
  return shown(quads, out < 1 ? [] : sounds);
};
