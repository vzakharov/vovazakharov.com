/**
 * Where a train's carriages are. Each is a stiff box on two bogies, so that it
 * stands along the line between them: across a bend's inside by its middle, and
 * out of it by its ends.
 */
import type { WithAlong } from '@/scene/shared/lib/plane';

import { METRE } from '@/cube/shared/lib/room-shape';

import {
  bendAt,
  besideAt,
  type Crossing,
  crossingAt,
  type Spot,
  TRACK,
  type TrainAt,
  wayBetween,
} from '../../line';
import type { Service } from './service';

/** A carriage's measures, in rooms: its floor and its roof from a platform's top, and its underside over the rails. */
export const COACH = {
  long: 10 * METRE,
  half: 1.35 * METRE,
  floor: 0.02 * METRE,
  roof: 2.1 * METRE,
  under: -0.72 * METRE,
  /** How far from its middle each of its bogies is: where its middle leans as far into a bend as its ends out of it. */
  bogie: 3.5 * METRE,
  /** How far from its middle the middle of each of its doorways is, two to a side, and how high they are from its floor. */
  doorway: 2.25 * METRE,
  doorHigh: 1.84 * METRE,
  /** How far one is from the next. */
  gap: 0.2 * METRE,
} as const;

const PITCH = COACH.long + COACH.gap;

/** Where a carriage is: its middle, and which way its line goes there, whichever way its train does. */
export type CarriageAt = WithAlong & Crossing;

/** Where the middle of the track a train has is, so far along its line. */
export function railsAt(
  { line, table }: Service,
  train: TrainAt,
  along: number,
): Spot {
  const { at, way } = crossingAt(line, along);
  const off = TRACK.off * besideAt(table, train, along);
  return [at[0] - way[1] * off, at[1] + way[0] * off];
}

/** How far along its line from a train's middle the middle of its `nth` carriage is, the first being the one farthest back along the line. */
export const fromMiddle = (carriages: number, nth: number): number =>
  (nth - (carriages - 1) / 2) * PITCH;

/** How far along its line a place is that is `ahead` of another on a train's own track, which a bend makes longer than the line outside it and shorter inside. */
function alongTrack(
  { line, table }: Service,
  train: TrainAt,
  from: number,
  ahead: number,
): number {
  const between = from + ahead / 2;
  const off = TRACK.off * besideAt(table, train, between);
  return from + ahead / (1 - off * bendAt(line, between));
}

/** A train's carriages, from the one farthest back along its line on. */
export const carriagesAt = (
  service: Service,
  train: TrainAt,
): readonly CarriageAt[] =>
  Array.from({ length: service.look.carriages }, (_, nth) => {
    const ahead = fromMiddle(service.look.carriages, nth);
    const along = alongTrack(service, train, train.along, ahead);
    const bogieAt = (reach: number): Spot =>
      railsAt(service, train, alongTrack(service, train, along, reach));
    const [back, front] = [bogieAt(-COACH.bogie), bogieAt(COACH.bogie)];
    return {
      along,
      at: [(back[0] + front[0]) / 2, (back[1] + front[1]) / 2],
      way: wayBetween(back, front),
    };
  });

/** Where a place is in a carriage's own frame: along it from its middle, and to the right of it. */
export function inCarriage({ at, way }: Crossing, [x, y]: Spot): Spot {
  const [dx, dy] = [x - at[0], y - at[1]];
  return [dx * way[0] + dy * way[1], dy * way[0] - dx * way[1]];
}

/** The place that is `along` and to the right `off` of a carriage's middle. */
export const fromCarriage = (
  { at, way }: Crossing,
  [along, off]: Spot,
): Spot => [
  at[0] + along * way[0] - off * way[1],
  at[1] + along * way[1] + off * way[0],
];
