import { keptIn } from '@/kernel/shared/cache';

import { METRE } from '@/cube/shared/lib/room-shape';
import {
  type Barrier,
  barriersRound,
  COACH,
  type Coach,
  coachesOf,
  crossingAt,
  maze,
  METRO_FLOOR,
  planted,
  type Pose,
  type Service,
  type Spot,
  trainsAt,
} from '@/cube/entities/world';

import { servicesNear } from '../../../maze';
import { fittedOut, wordOfLook } from './fittings';
import type { Ride, WithService } from './ride';

/** How many rooms off the end of a train it is in no body's way: what there is to stand on is asked for in the rooms about one alone. */
const CLEAR_OF = 3;

const { sideOf } = maze(planted);

const barriers = new Map<string, readonly Barrier[]>();

/** A place in a half of a carriage, in metres, as it is in the whole of it: the one behind faces the other `way`. */
const inWhole = ([ahead, right]: Spot, way: 1 | -1): Spot => [
  way * ahead * METRE,
  way * right * METRE,
];

/** What stands in a carriage of `service`, its cabs where the train ends. */
const fittingsOf = (
  { look }: Service,
  carriage: number,
): readonly Barrier[] => {
  const cabs = [carriage === 0, carriage === look.carriages - 1] as const;
  return keptIn(barriers, `${wordOfLook(look)} ${cabs.join(' ')}`, () => {
    const { solid } = fittedOut(look);
    const half = (hasCab: boolean, way: 1 | -1): Barrier[] =>
      solid(hasCab).flatMap(([from, to]) =>
        barriersRound(inWhole(from, way), inWhole(to, way)),
      );
    return [...half(cabs[0], -1), ...half(cabs[1], 1)];
  });
};

/** The carriages a body at `pose` may walk into or stand in at an instant, those of the line they `ride` on among them. */
export function coachesNear(
  pose: Pose,
  epochMs: number,
  ride: Ride | null,
): ReadonlyArray<Coach & WithService> {
  if (pose.n !== METRO_FLOOR) return [];
  const [x, y] = [Number(pose.x) + pose.u, Number(pose.y) + pose.v];
  const near = servicesNear(pose);
  const isTold =
    ride === null ||
    near.some(({ line }) => line.number === ride.service.line.number);
  const services = isTold ? near : [...near, ride.service];
  return services.flatMap((service) => {
    const reach = (service.look.carriages * COACH.long) / 2 + CLEAR_OF;
    return trainsAt(service, sideOf, epochMs).flatMap((train, nth) => {
      const { at } = crossingAt(service.line, train.along);
      if (Math.hypot(at[0] - x, at[1] - y) > reach) return [];
      return coachesOf(service, nth === 0 ? 0 : 1, train, (carriage) =>
        fittingsOf(service, carriage),
      ).map((coach) => ({ ...coach, service }));
    });
  });
}
