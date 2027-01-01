import { clamp, clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { nearestTurn, shortTurn } from '@/cube/shared/lib/turn';
import type { InRoom, OfNight, Setting } from '@/cube/entities/world';
import { type Floor, freePlace } from '@/cube/features/decor';

import { gapBetween, type Spot, type Standing, wayOver } from '../../../roam';
import type { InOrder } from '../../../scene';
import { FISH_SIZE, insideOf } from './spots';

/** Where it is in the water: its hips' place over the floor and how high, in room sides; how it is pitched, nose down being more, and rolled to its right, in radians; and how far it has come. */
type Swum = Standing & Record<'up' | 'bowed' | 'rocked' | 'swum', number>;

/** A swim from over its shoes and back there, as it is `t` seconds into it. */
export type Swim = { at: (t: number) => Swum };

/** Room sides a second, in no hurry; and how far on a swim is told by one dot after another. */
const SPEED = 0.088;
const APART = 0.012;

/** How many places of a room it goes round by, and with how much room about each. */
const PLACES = 5;
const ROOMY = 0.12;

/** How high its hips are as it swims, in the middle of the water, and how far up and down from there. */
const HIGH = { middle: 0.19, sways: 0.075 };

/** Dots either way of one that its heading there is taken over, twice; and how much way a radian of turning is worth to it, in room sides, which is how it slows down to turn. */
const LOOKS = 7;
const TURNS = 0.06;

/** Seconds it takes to rise from the floor and to be off, and as many to come down again. */
const SETS_OFF = 7;

const rolledFor = rollWith(
  roll.over(
    roll.key({ night: roll.int, inOrder: roll.int }),
    roll.struct({
      place: roll.over(roll.key({ nth: roll.int }), roll.uniform(0, 1)),
      next: roll.over(roll.key({ nth: roll.int }), roll.uniform(0, 1)),
      rises: roll.uniform(0, 2 * Math.PI),
      /** When it turns right over, of its whole swim. */
      rolls: roll.uniform(0.3, 0.7),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/fish-in-shoes/swim/${path}`),
);

/** Places of a room one after another, never the same twice running, until the way through them is `long`, and back to the first. */
function course(
  floor: Floor,
  from: InRoom,
  long: number,
  rolled: ReturnType<typeof rolledFor.at>,
): InRoom[] {
  const { elbows } = FISH_SIZE;
  const asked = { elbows, roomy: ROOMY };
  const places = [
    from,
    ...Array.from({ length: PLACES }, (_, nth) =>
      freePlace(floor, from, asked, rolled.place.at({ nth })),
    ),
  ];
  const ways = new Map<string, InRoom[]>();
  /** Past the first of its two places, which the way before it came to. */
  const wayFrom = (a: number, b: number): InRoom[] => {
    const key = `${String(a)} ${String(b)}`;
    const known = ways.get(key);
    if (known !== undefined) return known;
    const [one, other] = [places[a] ?? from, places[b] ?? from];
    const way = wayOver(floor, one, other, elbows).slice(1);
    ways.set(key, way);
    return way;
  };
  const corners: InRoom[] = [from];
  let [at, gone] = [0, 0];
  // A way through places that are all one place would never be long.
  for (let nth = 0; nth < 60; nth += 1) {
    if (gone >= long) break;
    const other = Math.floor(rolled.next.at({ nth }) * PLACES);
    const next = other < at ? other : other + 1;
    for (const corner of wayFrom(at, next)) {
      gone += gapBetween(corners.at(-1) ?? from, corner);
      corners.push(corner);
    }
    at = next;
  }
  return at === 0 ? corners : [...corners, ...wayFrom(at, 0)];
}

/** `corners` as dots `APART`. */
const dotted = (corners: readonly InRoom[]): InRoom[] =>
  corners.flatMap((corner, nth) => {
    const next = corners[nth + 1];
    if (next === undefined) return [corner];
    const steps = Math.max(1, Math.round(gapBetween(corner, next) / APART));
    return Array.from({ length: steps }, (_, step) => ({
      u: lerp(corner.u, next.u, step / steps),
      v: lerp(corner.v, next.v, step / steps),
    }));
  });

/** `dots` rounded as a fish turns, but where that would have it in something. */
function roundedOff(floor: Floor, dots: readonly InRoom[]): InRoom[] {
  const eased = (now: readonly InRoom[]): InRoom[] =>
    now.map((dot, nth) => {
      const [before, after] = [now[nth - 1], now[nth + 1]];
      if (before === undefined || after === undefined) return dot;
      const mean = {
        u: (before.u + 2 * dot.u + after.u) / 4,
        v: (before.v + 2 * dot.v + after.v) / 4,
      };
      const [was, is] = [floor.clearAt(dot), floor.clearAt(mean)];
      return is >= Math.min(was, FISH_SIZE.elbows) ? mean : dot;
    });
  let now = [...dots];
  for (let pass = 0; pass < 60; pass += 1) now = eased(now);
  return now;
}

/** `values`, each the mean of those about it, as they go on past either end. */
const blurred = (values: readonly number[]): number[] =>
  values.map((_, nth) => {
    let sum = 0;
    for (let by = -LOOKS; by <= LOOKS; by += 1) {
      sum += values[clamp(nth + by, 0, values.length - 1)] ?? 0;
    }
    return sum / (2 * LOOKS + 1);
  });

/** The short way round, a hair past half a turn to the left being half a turn to the right, whatever the last digits of it say. */
const turnBy = (angle: number): number => shortTurn(angle - 1e-3) + 1e-3;

/** Which way it looks at each of `dots`, told without a leap from the yaw nearest `first` on: where its way turns back on itself, it turns about there. */
function headings(dots: readonly InRoom[], first: number): number[] {
  const yaws: number[] = [];
  let now = first;
  for (const [nth, dot] of dots.entries()) {
    const next = dots[nth + 1];
    if (next !== undefined && gapBetween(dot, next) > 1e-6) {
      const way = Math.atan2(next.v - dot.v, next.u - dot.u);
      now += nth === 0 ? shortTurn(way - now) : turnBy(way - now);
    }
    yaws.push(now);
  }
  return blurred(blurred(yaws));
}

type SwimInWhich = OfNight & InOrder;

/** How it swims about a room for `lasts` seconds on a night, from `spot` and back there. */
export function swimIn(
  setting: Setting,
  spot: Spot,
  lasts: number,
  which: SwimInWhich,
): Swim {
  const floor = insideOf(setting);
  const rolled = rolledFor.at(which);
  const long = Math.max(0, lasts - SETS_OFF) * SPEED;
  const dots = roundedOff(floor, dotted(course(floor, spot.at, long, rolled)));
  const yaws = headings(dots, spot.at.yaw);
  const gones = [0];
  for (const [nth, dot] of dots.entries()) {
    const before = dots[nth - 1];
    if (before === undefined) continue;
    const turns = Math.abs((yaws[nth] ?? 0) - (yaws[nth - 1] ?? 0));
    gones.push((gones.at(-1) ?? 0) + gapBetween(before, dot) + TURNS * turns);
  }
  const measures = gones.at(-1) ?? 0;
  /** Where it is so far along, and which way it looks there. */
  const placeAt = (gone: number): Standing => {
    const held = clamp(gone, 0, measures);
    let [low, high] = [0, dots.length - 1];
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if ((gones[middle] ?? 0) <= held) low = middle;
      else high = middle;
    }
    const [a, b] = [dots[low] ?? spot.at, dots[high] ?? spot.at];
    const [from, to] = [gones[low] ?? 0, gones[high] ?? 0];
    const share = to > from ? (held - from) / (to - from) : 0;
    return {
      u: lerp(a.u, b.u, share),
      v: lerp(a.v, b.v, share),
      yaw: lerp(yaws[low] ?? 0, yaws[high] ?? 0, share),
    };
  };
  const ends = nearestTurn(placeAt(measures).yaw, spot.at.yaw);
  const waters = lasts - SETS_OFF;
  const highAt = (t: number): number => {
    const { middle, sways } = HIGH;
    const sway = Math.sin(0.23 * t + rolled.rises) + 0.5 * Math.sin(0.41 * t);
    return middle + (sways * sway) / 1.5;
  };
  return {
    at: (t) => {
      // Off slowly and there slowly, and now and then with a push of its tail.
      const share = clamp01((t - SETS_OFF / 2) / waters);
      const near = Math.min(share, 1 - share) * waters;
      const gathers = 4;
      const sets =
        near < gathers ? near ** 2 / (2 * gathers) : near - gathers / 2;
      const whole = waters - gathers;
      const gone = measures * (share < 0.5 ? sets / whole : 1 - sets / whole);
      const pushed = 0.02 * Math.sin(0.9 * t) * smooth(clamp01(near / gathers));
      const covered = clamp(gone + pushed, 0, measures);
      const swims = smooth(clamp01(Math.min(t, lasts - t) / SETS_OFF));
      const { u, v, yaw: way } = placeAt(covered);
      const rests = t < lasts / 2 ? spot.at.yaw : ends;
      const veers = placeAt(covered + 0.06).yaw - placeAt(covered - 0.02).yaw;
      const over = smooth(clamp01((t - rolled.rolls * lasts) / 2.6));
      return {
        u,
        v,
        yaw: lerp(rests, way, swims),
        up: highAt(t),
        bowed: -4 * (highAt(t + 0.5) - highAt(t - 0.5)) * swims,
        rocked: clamp(0.5 * veers, -0.6, 0.6) * swims + 2 * Math.PI * over,
        swum: covered,
      };
    },
  };
}
