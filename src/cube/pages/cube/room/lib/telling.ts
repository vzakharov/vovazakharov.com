import { placed, type Pose, type Room, type Vec3 } from '@/cube/entities/world';

/**
 * How many room sides from the middle of the eye's room a player's badge is
 * lettered and their hands are drawn: past it nobody could tell.
 */
const TOLD_WITHIN = 1.5;

/** Whether an eye in none of `seats` is near enough to a point of `pose`'s frame to tell a letter or a finger there. */
export function pastTelling(
  pose: Pose,
  seats: readonly Room[],
): (point: Vec3) => boolean {
  const middles = seats.map((seat): Vec3 => {
    const { origin, roomSide } = placed(pose, seat);
    return [origin[0] + roomSide / 2, origin[1], origin[2] + roomSide / 2];
  });
  return ([east, up, south]) =>
    middles.every(
      (middle) =>
        Math.hypot(east - middle[0], up - middle[1], south - middle[2]) >=
        TOLD_WITHIN,
    );
}
