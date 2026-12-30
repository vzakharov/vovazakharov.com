import type { Ranged, WithSpeed } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { InRoom, InSetting, OfNight } from '@/cube/entities/world';
import type { Climber, Stay } from '@/cube/features/creatures';
import { type Floor, freePlace } from '@/cube/features/decor';
import type { WithBeats } from '@/cube/widgets/jukebox';

import { type End, type Going, routed, thresholdOf } from '../../../roam';
import { bodyOn, feetOn, type Mark, type Pair } from '../../figure';
import {
  diceOf,
  type LateBy,
  type NumberName,
  REPERTOIRE,
  type Shown,
} from '../../numbers';
import { type Frame, markIn, pointIn } from './frame';
import { asBoth, type Both, groundsIn, SIZES } from './sizes';
import { type Danced, dancedAt, stagedIn } from './staging';

/** A way one of them goes, in seconds since dusk. */
type Gone = Ranged & { going: Going };

/** A number, and where in its room it is danced. */
type Placed = { danced: Danced; where: Frame };

/** The same, from its first beat on. */
type Staged = Placed & { onBeat: number };

/** They get from one place to another, each in its own time, out of what they did last and into what they do next. */
export type Walk = {
  goes: Both<Gone>;
  after: Pair | null;
  before: Pair | null;
};

/** A stretch of a stay: a number, or the way there. */
export type Part = Ranged &
  (({ does: 'number' } & Staged) | ({ does: 'walk' } & Walk));

/** A stay as it is gone about: one part after another, and the floor each does that on. */
export type Round = { bill: readonly Part[]; floors: Both<Floor> };

/** A stay to be gone about, by what `beats`: which of its night it is, what they `would` dance there, first things first, and where they are once out of their sheet, null where that does not hang. */
type Asked = OfNight &
  InSetting &
  LateBy &
  WithBeats &
  Climber & {
    visit: Stay;
    nthOfNight: number;
    would: readonly NumberName[];
    home: Both<Mark> | null;
  };

/** How fast the feet go, and how many seconds after them the big one comes through a door. */
export type Pace = WithSpeed & { lags: number };

const rolls = rollWith(
  roll.over(
    roll.key({ night: roll.int, stay: roll.int, nth: roll.int }),
    roll.uniform(0, 1),
  ),
  (path) => pathHash('0')(`cube/creatures/dancing-one/places/${path}`),
);

/** The numbers of a stay have chances of their own. */
const MOST_IN_A_STAY = 100;

/** `shown`, danced in the room `frame` says. */
export const placedIn = (
  frame: Frame,
  { body, feet, struck }: Shown,
): Shown => ({
  body: { ...body, ...markIn(frame, body) },
  feet: { ...feet, ...markIn(frame, feet) },
  struck: struck.map((stroke) => ({
    ...stroke,
    source: pointIn(frame, stroke.source),
  })),
});

const isMark = (at: Mark | End): at is Mark => 'yaw' in at;
const endAt = (at: Mark | End): End => {
  if (!isMark(at)) return at;
  const { u, v, yaw } = at;
  return { at: { u, v, yaw }, via: { u, v } };
};

/** A place both could be at a loss at, clear of each other. */
const APART = 0.24;

/** When both set out, or have to be there: one second for each. */
type When = Both<number>;

/** How they would go about a stay, by the numbers there is time and room for there. */
export function roundIn(asked: Asked, { speed, lags }: Pace): Round {
  const { visit, setting, night, nthOfNight, would, nightSpent, beats } = asked;
  const { home, climbTakes } = asked;
  const { enters, leaves, from, to } = visit;
  const floors = groundsIn(setting);
  const atHome = (): Both<Mark> => {
    if (home === null) throw new Error('They climb out of no sheet here');
    return home;
  };
  /** As they are out of their sheet, and as they go back in. */
  const stood = (): Pair => {
    const { body, feet } = atHome();
    return { body: bodyOn(body), feet: feetOn(feet) };
  };
  const [wakes, turnsIn] = [
    enters === null ? stood() : null,
    leaves === null ? stood() : null,
  ];
  const starts: Both<Mark | End> =
    enters === null ? atHome() : asBoth(() => thresholdOf(enters, true));
  const ends: Both<Mark | End> =
    leaves === null ? atHome() : asBoth(() => thresholdOf(leaves, false));
  const opens: When =
    enters === null
      ? asBoth(() => from + climbTakes)
      : { feet: from, body: from + lags };
  const closes: When =
    leaves === null
      ? asBoth(() => to - climbTakes)
      : { feet: to, body: to + lags };

  const wayTo = (a: Both<Mark | End>, b: Both<Mark | End>) =>
    asBoth((which) => {
      const { elbows } = SIZES[which];
      return routed(floors[which], [endAt(a[which]), endAt(b[which])], {
        speed,
        elbows,
      });
    });
  type Way = ReturnType<typeof wayTo>;
  const thereBy = (way: Way, out: When): number =>
    Math.max(out.feet + way.feet.wants, out.body + way.body.wants);

  type Fixed = Placed & {
    first: Shown;
    last: Shown;
    comes: Way;
    goes: Way;
  };
  /** The beats each of `fixed` opens on, `spare` more than they need left before every one; null where that is more than there are. */
  const laid = (fixed: readonly Fixed[], spare = 0): number[] | null => {
    let out = opens;
    const on = fixed.map(({ danced, comes }) => {
      const beat = Math.ceil(beats.at(thereBy(comes, out)) + spare);
      const over = beats.of(beat + danced.counts);
      out = asBoth(() => over);
      return beat;
    });
    const { goes } = fixed.at(-1) ?? {};
    if (goes === undefined) return on;
    const isLate = (['body', 'feet'] as const).some(
      (which) => out[which] + goes[which].wants > closes[which],
    );
    return isLate ? null : on;
  };

  let fixed: Fixed[] = [];
  const inRoom = (at: Mark | End): InRoom =>
    isMark(at) ? at : 'inside' in at ? at.inside : at.via;
  const added = (name: NumberName): Fixed | null => {
    const nth = fixed.length;
    const { last } = fixed.at(-1) ?? {};
    const at = last ?? starts;
    const { beats: lengths } = REPERTOIRE[name];
    const danced: Danced = {
      name,
      counts: lengths.from,
      throws: diceOf(night, nthOfNight * MOST_IN_A_STAY + nth),
      nightSpent,
    };
    const rolled = rolls.at({ night, stay: nthOfNight, nth });
    const stand = asBoth((which) => inRoom(at[which]));
    const where = stagedIn(setting, danced, stand, rolled);
    if (where === null) return null;
    const first = placedIn(where, dancedAt(danced, 0));
    const over = placedIn(where, dancedAt(danced, danced.counts));
    const [comes, goes] = [wayTo(at, first), wayTo(over, ends)];
    return { danced, where, first, last: over, comes, goes };
  };
  /** Whether there is time for `name` at all, wherever it might be danced. */
  const isTime = (name: NumberName): boolean => {
    const least = REPERTOIRE[name].beats.from;
    const done = fixed.at(-1);
    if (done === undefined) return true;
    const longer = { ...done.danced, counts: done.danced.counts + least };
    return laid([...fixed.slice(0, -1), { ...done, danced: longer }]) !== null;
  };
  const [first, ...rest] = would;
  // What is left of a long stay goes on what has been danced in it before.
  const wishes = [...(first === undefined ? [] : [first]), ...rest, ...rest];
  for (const name of [...wishes, ...rest]) {
    if (fixed.at(-1)?.danced.name === name || !isTime(name)) continue;
    const one = added(name);
    if (one !== null && laid([...fixed, one]) !== null) fixed.push(one);
  }
  // Each goes on for as long as it may, the first of them first.
  for (let nth = 0; nth < fixed.length; nth += 1) {
    for (;;) {
      const longer = fixed.map((one, which): Fixed => {
        const { danced } = one;
        const { roundsOf, to: most } = REPERTOIRE[danced.name].beats;
        const longest = {
          ...danced,
          counts: Math.min(most, danced.counts + roundsOf),
        };
        return which === nth ? { ...one, danced: longest } : one;
      });
      const isLonger = longer[nth]?.danced.counts !== fixed[nth]?.danced.counts;
      if (!isLonger || laid(longer) === null) break;
      fixed = longer;
    }
  }
  let spare = 0;
  while (fixed.length > 0 && laid(fixed, spare + 1) !== null) spare += 1;
  const on = laid(fixed, spare) ?? [];

  const bill: Part[] = [];
  const walk = (
    way: Way,
    [out, until]: readonly [When, When],
    after: Pair | null,
    before: Pair | null,
  ): void => {
    bill.push({
      does: 'walk',
      from: out.feet,
      to: until.feet,
      after,
      before,
      goes: asBoth((which) => ({
        from: out[which],
        to: until[which],
        going: way[which].goneIn(until[which] - out[which]),
      })),
    });
  };
  let out = opens;
  let after = wakes;
  for (const [
    nth,
    { danced, where, first: before, comes },
  ] of fixed.entries()) {
    const beat = on[nth] ?? 0;
    const [begins, over] = [beats.of(beat), beats.of(beat + danced.counts)];
    walk(comes, [out, asBoth(() => begins)], after, before);
    bill.push({
      does: 'number',
      from: begins,
      to: over,
      danced,
      where,
      onBeat: beat,
    });
    out = asBoth(() => over);
    after = placedIn(where, dancedAt(danced, danced.counts));
  }
  if (fixed.length > 0 || would.length === 0) {
    walk(wayTo(after ?? starts, ends), [out, closes], after, turnsIn);
    return { bill, floors };
  }
  // Room for nothing: each finds a place, and is there until it is time.
  const places = (which: 'body' | 'feet', nth: number): Mark => {
    const { elbows, dances } = SIZES[which];
    const rolled = rolls.at({ night, stay: nthOfNight, nth });
    const stands = inRoom(starts[which]);
    const free = { elbows, roomy: dances[0] };
    const yaw = 2 * Math.PI * rolled;
    return { ...freePlace(floors[which], stands, free, rolled), yaw };
  };
  const body = places('body', 0);
  const isApart = ({ u, v }: Mark) =>
    Math.hypot(u - body.u, v - body.v) > APART;
  const tried = Array.from({ length: 12 }, (_, nth) => places('feet', nth + 1));
  const feet = tried.find((at) => isApart(at)) ?? body;
  const there = { body, feet };
  const way = wayTo(starts, there);
  const by = asBoth(() => thereBy(way, opens));
  walk(way, [opens, by], wakes, null);
  walk(wayTo(there, ends), [by, closes], null, turnsIn);
  return { bill, floors };
}
