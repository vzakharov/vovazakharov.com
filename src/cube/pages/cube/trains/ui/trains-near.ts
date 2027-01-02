import { keptIn } from '@/kernel/shared/cache';

import { stationLamps } from '@/cube/entities/theme';
import {
  crossingAt,
  maze,
  METRO_FLOOR,
  planted,
  platformAlong,
  type Pose,
  type Room,
  type Service,
  type Spot,
  type TrainAt,
  type TrainLook,
  trainsAt,
} from '@/cube/entities/world';

import { coachOf, type Fitted } from '../../carriages';
import { FAR } from '../../lens';
import { servicesNear } from '../../maze';
import { stationLookBy } from '../../stations';
import { isInSight } from '../lib/sightline';
import { type PlatformLit, type TrainSeen, trainSeen } from '../lib/train-seen';

/** How many rooms off a train is drawn and lights its tunnel though it may be out of sight, and how many off one in sight is. */
const ABOUT = FAR + 8;
const IN_SIGHT = 120;

const { sideOf, stationOf } = maze(planted);

const fittings = new Map<string, Fitted>();
const platforms = new Map<string, PlatformLit>();

/** A word for what a line's carriages look like: no two of one word differ. */
export const wordOfLook = ({ kind, looksBy }: TrainLook): string =>
  `${kind} ${String(looksBy)}`;

const roomAt = ([x, y]: Spot): Room => ({
  n: METRO_FLOOR,
  x: BigInt(Math.floor(x)),
  y: BigInt(Math.floor(y)),
});

/** The platform a train is at, or is about to be or was. */
function platformBy(
  { line }: Service,
  { along, heading }: TrainAt,
): PlatformLit | null {
  for (const ahead of [0, 1, -1]) {
    const at = along + ahead * heading * 5.5;
    const beside = platformAlong(line, at);
    if (beside === null) continue;
    const middle = (beside[0] + beside[1]) / 2;
    const room = roomAt(crossingAt(line, middle).at);
    const key = `${String(room.x)} ${String(room.y)}`;
    return keptIn(platforms, key, () => ({
      along: beside,
      shade: stationLamps(stationLookBy({ stationOf }, room)),
    }));
  }
  return null;
}

/**
 * The trains near an eye at `pose`, the nearest first, as they are at an
 * instant in the frame whose first room is `frame`: what is drawn, and what
 * lights it.
 */
export function trainsNear(
  frame: Room,
  pose: Pose,
  epochMs: number,
): readonly TrainSeen[] {
  if (pose.n !== METRO_FLOOR || frame.n !== METRO_FLOOR) return [];
  const from: Spot = [Number(frame.x), Number(frame.y)];
  const eye: Spot = [Number(pose.x) + pose.u, Number(pose.y) + pose.v];
  return servicesNear(pose)
    .flatMap((service) =>
      trainsAt(service, sideOf, epochMs).flatMap((train) => {
        const { line, look } = service;
        const { along } = train;
        const { at: by } = crossingAt(line, along);
        const off = Math.hypot(by[0] - eye[0], by[1] - eye[1]);
        const isSeen = (toward: 1 | -1): boolean =>
          isInSight({ line, along, toward, by }, eye, IN_SIGHT);
        if (off > ABOUT && !isSeen(1) && !isSeen(-1)) return [];
        const fitted = keptIn(fittings, wordOfLook(look), () => coachOf(look));
        const platform = platformBy(service, train);
        return [
          { off, seen: trainSeen(service, train, fitted, platform, from) },
        ];
      }),
    )
    .toSorted((a, b) => a.off - b.off)
    .map(({ seen }) => seen);
}
