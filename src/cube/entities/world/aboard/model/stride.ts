import type { WithKey } from '@/kernel/shared/typings';

import type { CoachName } from '@/cube/shared/backend-protocol';

import { type SideDice, type Spot, trainsAt } from '../../line';
import { METRO_FLOOR } from '../../metro';
import type { Room } from '../../room';
import { fromMiddle, railsAt, type Service } from '../../train';

/**
 * As much of a line as is drawn at once for who rides it, by a `key` of its
 * own: a train goes through rooms too fast for each to be drawn as it comes.
 */
export type Stride = WithKey & {
  /** The room it begins in. */
  begins: Room;
  /** Those past it that it is seen from as well. */
  past: readonly Room[];
  /** Those the next is seen from, and this one is not. */
  onward: readonly Room[];
};

/** How many rooms of its line a stride is, how many more past its end it is drawn for, while the next is made, and how far apart it is seen from. */
const LONG = 6;
const PAST = 4;
const SEATS_EVERY = 2;

/** The stride somebody in a carriage is in at an instant. */
export function strideOf(
  service: Service,
  sideOf: SideDice,
  { train: nth, carriage }: CoachName,
  epochMs: number,
): Stride {
  const { line, look } = service;
  const train = trainsAt(service, sideOf, epochMs)[nth];
  const { heading } = train;
  const along = train.along + fromMiddle(look.carriages, carriage);
  const since = Math.floor((along * heading) / LONG) * LONG;
  const roomAt = (on: number): Room => {
    const [x, y]: Spot = railsAt(service, train, (since + on) * heading);
    return {
      n: METRO_FLOOR,
      x: BigInt(Math.floor(x)),
      y: BigInt(Math.floor(y)),
    };
  };
  const seatsFrom = (from: number, to: number): Room[] =>
    Array.from({ length: (to - from) / SEATS_EVERY + 1 }, (_, at) =>
      roomAt(from + at * SEATS_EVERY),
    );
  return {
    key: `${line.number} ${heading} ${since}`,
    begins: roomAt(0),
    past: seatsFrom(SEATS_EVERY, LONG + PAST),
    onward: seatsFrom(LONG + PAST + SEATS_EVERY, 2 * LONG + PAST),
  };
}
