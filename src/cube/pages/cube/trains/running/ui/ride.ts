import type { Aboard, CoachName } from '@/cube/shared/backend-protocol';
import type { Underfoot } from '@/cube/shared/lib/acoustics';
import {
  type CarriageAt,
  carriageOf,
  maze,
  planted,
  type Room,
  type Service,
  type Stride,
  strideOf,
  type Sway,
  swayOf,
} from '@/cube/entities/world';

import { linesLaid, servicesNear } from '../../../maze';
import { fittedOut } from './fittings';

/** `service` is the line it is of, with its trains. */
export type WithService = { service: Service };

/** Somebody in a train, and where in it they are. */
export type Ride = WithService & { aboard: Aboard };

const { sideOf } = maze(planted);

const serviceOf = (
  { line: number }: CoachName,
  by: Room,
): Service | undefined =>
  servicesNear(by).find(({ line }) => line.number === number);

/** Where the carriage so named is at an instant; null where no line laid by `by` has one. */
export function carriageNamed(
  of: CoachName,
  by: Room,
  epochMs: number,
): CarriageAt | null {
  const service = serviceOf(of, by);
  return service ? carriageOf(service, sideOf, of, epochMs) : null;
}

/** What is underfoot in a carriage of a line. */
export const floorIn = ({ service }: WithService): Underfoot =>
  fittedOut(service.look).footing;

/** What is underfoot in the carriage so named, the same way. */
export function underfootIn(of: CoachName, by: Room): Underfoot | null {
  const service = serviceOf(of, by);
  return service ? floorIn({ service }) : null;
}

/** Where the carriage somebody rides in is at an instant. */
export function carriageAt(
  { service, aboard }: Ride,
  epochMs: number,
): CarriageAt {
  const carriage = carriageOf(service, sideOf, aboard, epochMs);
  if (carriage === null) throw new Error('A ride in no carriage of its train');
  return carriage;
}

/** What that carriage does to them. */
export const swayAt = ({ service, aboard }: Ride, epochMs: number): Sway =>
  swayOf(service, sideOf, aboard, epochMs);

/** What of its line is drawn at once for them. */
export const strideIn = ({ service, aboard }: Ride, epochMs: number): Stride =>
  strideOf(service, sideOf, aboard, epochMs);

/** The ride of somebody who was `aboard` a train by `room`, once its line is laid; null where the world has no such carriage any more. */
export async function rideOf(aboard: Aboard, room: Room): Promise<Ride | null> {
  await linesLaid(room);
  const service = serviceOf(aboard, room);
  return service && aboard.carriage < service.look.carriages
    ? { service, aboard }
    : null;
}
