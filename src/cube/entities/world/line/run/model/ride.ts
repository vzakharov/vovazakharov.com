/**
 * How fast a train goes at each place of its line, from one stand to the next:
 * as fast as it may, held to less in a bend, gathering speed and braking no
 * harder than it does.
 */
import type { WithSpeed } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';
import type { WithAlong } from '@/scene/shared/lib/plane';

import { bendAt, placeIn, type Run } from './run';

/** What a train can do, in rooms and seconds. */
export type Moves = WithSpeed & {
  /** How much speed it gathers in a second, and loses braking. */
  pull: number;
  /** How hard a bend may push whoever is in it, as `pull` is told, before it is slowed for. */
  push: number;
};

/** A line's places in turn from its first stand on, how fast a train is at each, and how long it has ridden by then, its stays left out. */
export type Ride = {
  alongs: Float64Array;
  speeds: Float64Array;
  seconds: Float64Array;
};

/** Points no farther from a stand than this, in rooms, count as it. */
const AT_STAND = 0.01;

export function rideOf(run: Run, { speed, pull, push }: Moves): Ride {
  const { stands, isCircle, extent } = run;
  const first = stands[0] ?? 0;
  const stops = isCircle ? [...stands, first + extent] : stands;
  const last = stops.at(-1) ?? first;
  const isStop = (along: number): boolean =>
    stops.some((stop) => Math.abs(stop - along) <= AT_STAND);
  // Once round from a circle line's first stand goes past where its points begin.
  const round = isCircle ? run.alongs.slice(1).map((one) => one + extent) : [];
  const points = [...run.alongs, ...round].filter(
    (along) => along > first && along < last && !isStop(along),
  );
  const alongs = Float64Array.from([...points, ...stops]).toSorted();
  const speeds = alongs.map((along) => {
    if (isStop(along)) return 0;
    const bend = Math.abs(bendAt(run, along));
    return bend * speed * speed > push ? Math.sqrt(push / bend) : speed;
  });
  /** Holds the speed at a place to what it can be changed to since the one before it, either way. */
  const hold = (nth: number, before: number): void => {
    const gone = Math.abs((alongs[nth] ?? 0) - (alongs[before] ?? 0));
    const was = speeds[before] ?? 0;
    const most = Math.sqrt(was * was + 2 * pull * gone);
    speeds[nth] = Math.min(speeds[nth] ?? 0, most);
  };
  for (let nth = 1; nth < alongs.length; nth += 1) hold(nth, nth - 1);
  for (let nth = alongs.length - 2; nth >= 0; nth -= 1) hold(nth, nth + 1);
  const seconds = new Float64Array(alongs.length);
  for (let nth = 1; nth < alongs.length; nth += 1) {
    const gone = (alongs[nth] ?? 0) - (alongs[nth - 1] ?? 0);
    const both = (speeds[nth] ?? 0) + (speeds[nth - 1] ?? 0);
    seconds[nth] = (seconds[nth - 1] ?? 0) + (2 * gone) / both;
  }
  return { alongs, speeds, seconds };
}

/** Where a train is that has ridden so long, its stays left out, and how fast it goes. */
export function riddenTo(ride: Ride, ridden: number): WithAlong & WithSpeed {
  const nth = placeIn(ride.seconds, ridden);
  const [from, to] = [ride.seconds[nth] ?? 0, ride.seconds[nth + 1] ?? 0];
  const [slow, fast] = [ride.speeds[nth] ?? 0, ride.speeds[nth + 1] ?? 0];
  const since = clamp(ridden - from, 0, to - from);
  const gained = ((fast - slow) * since) / (to - from);
  return {
    along: (ride.alongs[nth] ?? 0) + (slow + gained / 2) * since,
    speed: slow + gained,
  };
}

/** How long a train has ridden when it comes to a place `along`. */
export function riddenBy(ride: Ride, along: number): number {
  const nth = placeIn(ride.alongs, along);
  const [from, to] = [ride.alongs[nth] ?? 0, ride.alongs[nth + 1] ?? 0];
  const [slow, fast] = [ride.speeds[nth] ?? 0, ride.speeds[nth + 1] ?? 0];
  const gone = clamp(along - from, 0, to - from);
  // Speed squared grows evenly with the way gone.
  const now = Math.sqrt(
    slow * slow + ((fast * fast - slow * slow) * gone) / (to - from),
  );
  return (
    (ride.seconds[nth] ?? 0) + (gone === 0 ? 0 : (2 * gone) / (slow + now))
  );
}
