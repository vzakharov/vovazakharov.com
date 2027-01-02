/**
 * A line has two trains, one each way. On a line with ends each goes to the one
 * end and back, half of that after the other, so the two come to the two ends
 * at one moment, always. A circle line's go round and round, one each way.
 *
 * At an end a train stands at either of the two platforms, whichever its dice
 * say, and crosses over to the track of its own way just before the platform or
 * just after it. At a Central another line ends at the same two platforms: of
 * two trains there at once the one that came second has the other platform.
 */
import type { WithSpeed } from '@/kernel/shared/typings';

import { lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';
import type { WithAlong } from '@/scene/shared/lib/plane';

import {
  type LineWithStands,
  type Moves,
  type Pace,
  paceOf,
  riddenTo,
  type Run,
} from '../../run';

/** Which of a tunnel's two tracks, by the way its line is told: the right one, or the left. */
export type Side = 1 | -1;

const otherSide = (side: Side): Side => (side === 1 ? -1 : 1);

/** How long a train stands, in seconds: at a station on its way, and at an end, while its driver walks to the other cab. */
const STAY = 20;
export const END_STAY = 45;
/** How long before it stands and after it leaves a train is over a platform's track, in seconds, and somewhat more. */
const OVER = 15;

/** When a train's doors begin to open after it stands, when they have begun to shut before it leaves, and how long either takes, in seconds. */
const DOORS = { after: 1, before: 4, take: 1.6 } as const;

/** Where the points to the other track are, in rooms from where a train stands at an end: past the platform's own end, and a train's. */
const POINTS = { from: 7.5, to: 15.5 } as const;

/** A stand on a train's way: which station it is, by its place among the line's, and when it is there, in seconds since the way began, and how long it has ridden by then. */
type Call = { stop: number; comesAt: number; leavesAt: number; ridden: number };

/** Which track the `nth` train to come to an end of a line is rolled. */
type WithSides = { sideOf: (end: 0 | 1, nth: number) => Side };

/** What is rolled for a line: that, and how far into their way its trains are as the clock begins, from 0 to 1. */
export type LineDice = WithSides & { phases: readonly [number, number] };

/** When a line's trains are where, but for what another line has them do. */
export type Timetable = LineWithStands &
  WithSides & {
    pace: Pace;
    /** Its stands from the one end to the other, or round, and those on the way back. */
    calls: readonly [readonly Call[], readonly Call[]];
    /** How long one way takes, in seconds. */
    takes: number;
    /** When a way of either train's began, in seconds of the clock: both at once where the line has ends. */
    began: readonly [number, number];
  };

/** A line that ends at the same platforms, and by which of its ends. */
export type Beside = { table: Timetable; end: 0 | 1 };

/** A line's timetable, and the lines it shares a Central with, at its first end and at its last. */
export type Trains = {
  table: Timetable;
  beside: readonly [Beside | null, Beside | null];
};

/** Where a train is, and how it goes. */
export type TrainAt = WithAlong &
  WithSpeed & {
    /** Which way its front is, by its line's: its speed is never below 0. */
    heading: Side;
    /** The tracks it has at its line's two ends, the one it left last and the one it comes to next. */
    sides: readonly [Side, Side];
    /** The station it stands at, for how long by now, and how long it will yet; null on the way. */
    stand: { stop: number; stood: number; left: number } | null;
  };

/** The stands of one way, from the first on. */
function callsOf(
  run: Run,
  pace: Pace,
  isBack: boolean,
): { calls: readonly Call[]; takes: number } {
  const { stands, isCircle, long } = run;
  const places = isCircle ? [...stands, (stands[0] ?? 0) + long] : stands;
  const whole = pace.seconds.at(-1) ?? 0;
  const ridden = places.map((along) => {
    const since = pace.seconds[pace.alongs.indexOf(along)] ?? 0;
    return isBack ? whole - since : since;
  });
  const inTurn = [...places.keys()];
  if (isBack) inTurn.reverse();
  let comesAt = 0;
  const calls = inTurn.slice(0, -1).map((stop, nth): Call => {
    const stay = nth === 0 && !isCircle ? END_STAY : STAY;
    const [now, next] = [ridden[stop] ?? 0, ridden[inTurn[nth + 1] ?? 0] ?? 0];
    const call = { stop: stop % stands.length, comesAt, ridden: now };
    const leavesAt = comesAt + stay;
    comesAt = leavesAt + next - now;
    return { ...call, leavesAt };
  });
  return { calls, takes: comesAt };
}

export function timetableOf(
  run: Run,
  moves: Moves,
  { phases, sideOf }: LineDice,
): Timetable {
  const { number, isCircle, met, stands } = run;
  const [first, second] = phases;
  const pace = paceOf(run, moves);
  const { calls: there, takes } = callsOf(run, pace, false);
  const { calls: back } = callsOf(run, pace, true);
  return {
    number,
    isCircle,
    met,
    stands,
    pace,
    calls: [there, back],
    takes,
    began: [first * takes, (isCircle ? second : first) * takes],
    sideOf,
  };
}

/** Which way, counted from the clock's beginning, a train is on at `seconds`, and when that began. */
function wayAt(
  { began, takes }: Timetable,
  nth: 0 | 1,
  seconds: number,
): { nthWay: number; since: number } {
  const nthWay = Math.floor((seconds - began[nth]) / takes);
  return { nthWay, since: seconds - began[nth] - nthWay * takes };
}

/** The track of the `nth` train to come to an end of a line. */
function sideAt({ table, beside }: Trains, end: 0 | 1, nth: number): Side {
  const own = table.sideOf(end, nth);
  const other = beside[end];
  if (other === null) return own;
  const comesAt = table.began[0] + nth * table.takes;
  // The other line's last one to have come: two of its own are minutes apart.
  const { nthWay, since } = wayAt(other.table, 0, comesAt);
  if (since > END_STAY + 2 * OVER) return own;
  const taken = other.table.sideOf(other.end, nthWay);
  // Two lines told on from one another have one right side between them.
  const theirs = other.end === end ? otherSide(taken) : taken;
  return theirs === own ? otherSide(own) : own;
}

/** Where a line's two trains are at `epochMs`, always in one order. */
export function trainsAt(
  trains: Trains,
  epochMs: number,
): readonly [TrainAt, TrainAt] {
  const { table } = trains;
  const trainAt = (nth: 0 | 1): TrainAt => {
    const { nthWay, since } = wayAt(table, nth, epochMs / 1000);
    const isBack = table.isCircle ? nth === 1 : (nthWay + nth) % 2 !== 0;
    const calls = table.calls[isBack ? 1 : 0];
    const nthCall = calls.findLastIndex(({ comesAt }) => comesAt <= since);
    const call = calls[Math.max(0, nthCall)];
    if (call === undefined) throw new Error('A line with no stations');
    const { stop, comesAt, leavesAt, ridden } = call;
    const rode = ridden + Math.max(0, since - leavesAt);
    const whole = table.pace.seconds.at(-1) ?? 0;
    const { along, speed } = riddenTo(table.pace, isBack ? whole - rode : rode);
    const ahead: Side = isBack ? -1 : 1;
    const isStanding = since < leavesAt;
    const isTurning = !table.isCircle && nthCall === 0;
    const turnsAt = isTurning ? END_STAY / 2 : 0;
    return {
      along,
      speed: isStanding ? 0 : speed,
      heading: since < turnsAt ? otherSide(ahead) : ahead,
      sides: table.isCircle
        ? [ahead, ahead]
        : [
            sideAt(trains, 0, isBack ? nthWay + 1 : nthWay),
            sideAt(trains, 1, isBack ? nthWay : nthWay + 1),
          ],
      stand: isStanding
        ? { stop, stood: since - comesAt, left: leavesAt - since }
        : null,
    };
  };
  return [trainAt(0), trainAt(1)];
}

/** Which track a train has, or is to have, so far along its line: 1 the right one, -1 the left, and between them where it crosses over. */
export function besideAt(
  { stands, isCircle }: Timetable,
  { heading, sides }: TrainAt,
  along: number,
): number {
  if (isCircle) return heading;
  const fromFirst = along - (stands[0] ?? 0);
  const fromLast = (stands.at(-1) ?? 0) - along;
  const side = sides[fromFirst < fromLast ? 0 : 1];
  const from = Math.min(fromFirst, fromLast);
  return lerp(side, heading, smoothstep(POINTS.from, POINTS.to, from));
}

/** How far the doors of a train are open, from 0 to 1. */
export function doorsOpen({ stand }: TrainAt): number {
  if (stand === null) return 0;
  const { after, before, take } = DOORS;
  const opened = ramp(stand.stood, after, after + take);
  return Math.min(opened, ramp(stand.left, before - take, before));
}
