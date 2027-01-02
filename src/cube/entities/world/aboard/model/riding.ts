/** Where somebody is in a train, which goes with it. */
import type { Aboard, CoachName } from '@/cube/shared/backend-protocol';
import { positiveTurn } from '@/cube/shared/lib/turn';

import type { Crossing, Spot } from '../../line';
import { METRO_FLOOR } from '../../metro';
import type { GroundPose } from '../../room';
import { fromCarriage, inCarriage } from '../../train';
import { type Coach, isInCoach } from './coach';

/** Radians a carriage is turned by, as a gaze is. */
const turnOf = ({ way }: Crossing): number => Math.atan2(way[1], way[0]);

/** Where one at `pose` is in the carriage named `of`, which is at `carriage`, between its walls or not. */
export function seatIn(
  of: CoachName,
  carriage: Crossing,
  { x, y, u, v, yaw }: GroundPose,
): Aboard {
  const at: Spot = [Number(x) + u, Number(y) + v];
  const [ahead, right] = inCarriage(carriage, at);
  const turned = positiveTurn(yaw - turnOf(carriage));
  return { ...of, ahead, right, turned };
}

/** Where one at `pose` is in whichever of `coaches` has them in it; null for in none. */
export function aboardAt(
  coaches: readonly Coach[],
  pose: GroundPose,
): Aboard | null {
  if (pose.n !== METRO_FLOOR) return null;
  for (const coach of coaches) {
    const seat = seatIn(coach.of, coach, pose);
    if (isInCoach([seat.ahead, seat.right])) return seat;
  }
  return null;
}

/** `pose` with the carriage it is `aboard`, which is now at `carriage`: gone with it, and turned as it has turned. */
export function carriedBy<P extends GroundPose>(
  carriage: Crossing,
  { ahead, right, turned }: Aboard,
  pose: P,
): P {
  const [x, y] = fromCarriage(carriage, [ahead, right]);
  const [west, north] = [Math.floor(x), Math.floor(y)];
  return {
    ...pose,
    n: METRO_FLOOR,
    x: BigInt(west),
    y: BigInt(north),
    u: x - west,
    v: y - north,
    yaw: positiveTurn(turned + turnOf(carriage)),
  };
}
