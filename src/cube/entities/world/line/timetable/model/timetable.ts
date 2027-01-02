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
  riddenTo,
  type Ride,
  rideOf,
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
type Call = { stop: number; arrivesAt: number; leavesAt: number; rode: number };

/** Which track the `nth` train to come to an end of a line is rolled, a line by its number. */
export type SideDice = (line: number, end: 0 | 1, nth: number) => Side;

/** When a line's trains are where, but for what another line has them do. */
export type Timetable = LineWithStands & {
  ride: Ride;
  /** Its stands from the one end to the other, or round, and those on the way back. */
  calls: readonly [readonly Call[], readonly Call[]];
  /** How long one way lasts, in seconds. */
  eachWay: number;
  /** When a way of either train's began, in seconds of the clock: both at once where the line has ends. */
  began: readonly [number, number];
};

type WithTable = { table: Timetable };

/** Which end of a line: its first, or its last. */
export type ByEnd = { end: 0 | 1 };

/** A line that ends at the same platforms, and by which of its ends. */
export type Beside = WithTable & ByEnd;

/** A line's timetable, and the lines it shares a Central with, at its first end and at its last. */
export type Trains = WithTable & {
  beside: readonly [Beside | null, Beside | null];
};

export type WithSideDice = { sideOf: SideDice };

/** Whose trains, and by what dice they take their tracks. */
type Asked = Trains & WithSideDice;

/** How a train goes: which way its front is, by its line's, and how fast, never below 0. */
export type Headed = WithSpeed & { heading: Side };

/** Where a train is, and how it goes. */
export type TrainAt = WithAlong &
  Headed & {
    /** The tracks it has at its line's two ends, the one it left last and the one it comes to next. */
    sides: readonly [Side, Side];
    /** The station it stands at, for how long by now, and how long it will yet; null on the way. */
    stand: { stop: number; stood: number; left: number } | null;
  };

/** The stands of one way, from the first on. */
function callsOf(
  run: Run,
  ride: Ride,
  isBack: boolean,
): { calls: readonly Call[]; lasts: number } {
  const { stands, isCircle, extent } = run;
  const places = isCircle ? [...stands, (stands[0] ?? 0) + extent] : stands;
  const whole = ride.seconds.at(-1) ?? 0;
  const ridden = places.map((along) => {
    const since = ride.seconds[ride.alongs.indexOf(along)] ?? 0;
    return isBack ? whole - since : since;
  });
  const inTurn = [...places.keys()];
  if (isBack) inTurn.reverse();
  let arrivesAt = 0;
  const calls = inTurn.slice(0, -1).map((stop, nth): Call => {
    const stay = nth === 0 && !isCircle ? END_STAY : STAY;
    const [now, next] = [ridden[stop] ?? 0, ridden[inTurn[nth + 1] ?? 0] ?? 0];
    const call = { stop: stop % stands.length, arrivesAt, rode: now };
    const leavesAt = arrivesAt + stay;
    arrivesAt = leavesAt + next - now;
    return { ...call, leavesAt };
  });
  return { calls, lasts: arrivesAt };
}

/** The timetable of a line whose trains are `phases` of their way into it, from 0 to 1, as the clock begins. */
export function timetableOf(
  run: Run,
  moves: Moves,
  phases: readonly [number, number],
): Timetable {
  const { number, isCircle, met, stands } = run;
  const [first, second] = phases;
  const ride = rideOf(run, moves);
  const { calls: there, lasts } = callsOf(run, ride, false);
  const { calls: back } = callsOf(run, ride, true);
  return {
    number,
    isCircle,
    met,
    stands,
    ride,
    calls: [there, back],
    eachWay: lasts,
    began: [first * lasts, (isCircle ? second : first) * lasts],
  };
}

/** Which way, counted from the clock's beginning, a train is on at `seconds`, and when that began. */
function wayAt(
  { began, eachWay }: Timetable,
  nth: 0 | 1,
  seconds: number,
): { nthWay: number; since: number } {
  const nthWay = Math.floor((seconds - began[nth]) / eachWay);
  return { nthWay, since: seconds - began[nth] - nthWay * eachWay };
}

/** The track of the `nth` train to come to an end of a line. */
function sideAt(
  { table, beside, sideOf }: Asked,
  end: 0 | 1,
  nth: number,
): Side {
  const own = sideOf(table.number, end, nth);
  const other = beside[end];
  if (other === null) return own;
  const arrivesAt = table.began[0] + nth * table.eachWay;
  // The other line's last one to have come: two of its own are minutes apart.
  const { nthWay, since } = wayAt(other.table, 0, arrivesAt);
  if (since > END_STAY + 2 * OVER) return own;
  const taken = sideOf(other.table.number, other.end, nthWay);
  // Two lines told on from one another have one right side between them.
  const theirs = other.end === end ? otherSide(taken) : taken;
  return theirs === own ? otherSide(own) : own;
}

/** Where a line's two trains are at `epochMs`, always in one order. */
export function trainsAt(
  trains: Trains,
  sideOf: SideDice,
  epochMs: number,
): readonly [TrainAt, TrainAt] {
  const { table } = trains;
  const asked = { ...trains, sideOf };
  const trainAt = (nth: 0 | 1): TrainAt => {
    const { nthWay, since } = wayAt(table, nth, epochMs / 1000);
    const isBack = table.isCircle ? nth === 1 : (nthWay + nth) % 2 !== 0;
    const calls = table.calls[isBack ? 1 : 0];
    const nthCall = calls.findLastIndex(({ arrivesAt }) => arrivesAt <= since);
    const call = calls[Math.max(0, nthCall)];
    if (call === undefined) throw new Error('A line with no stations');
    const { stop, arrivesAt, leavesAt, rode } = call;
    const gone = rode + Math.max(0, since - leavesAt);
    const whole = table.ride.seconds.at(-1) ?? 0;
    const { along, speed } = riddenTo(table.ride, isBack ? whole - gone : gone);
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
            sideAt(asked, 0, isBack ? nthWay + 1 : nthWay),
            sideAt(asked, 1, isBack ? nthWay : nthWay + 1),
          ],
      stand: isStanding
        ? { stop, stood: since - arrivesAt, left: leavesAt - since }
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
