import { unsmooth } from '@/scene/shared/lib/ease';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type Ajar,
  carried,
  type Doors,
  type DoorWall,
  type Facing,
  fromOtherSide,
  type Grounded,
  type InRoom,
  isSameWall,
  type Pose,
  type Posed,
  type Room,
  roomBeyond,
  type Walls,
  wallsAround,
  type WithArches,
} from '@/cube/entities/world';

import { rise } from './ease';
import { canReach, HAND_REACH } from './press';

/** The door somebody else has open before a body, null where nobody has. */
export type WithPushed = { pushed: Ajar | null };

/** Water on a floor: `wading` is how deep it stands over that, in room sides. */
type WithWater = { wading: number };

/**
 * Walls a body walks among: `isDoor` says which are doors, none where it is
 * absent, `ajar` is the door the body holds open, and `beyond` says where a
 * door gone through as `door` faces leads this instant, null for one that
<<<<<<< HEAD
 * leads to the room behind it, as every door does where it is absent.
 * `footingOf` says what there is to stand on between them.
 */
export type Ways = Walls &
  Grounded &
  Partial<Doors & WithArches & WithPushed> & {
=======
 * leads to the room behind it, as every door does where it is absent. `wading`
 * is the water it stands in, none where it is absent.
 */
export type Ways = Walls &
  Partial<Doors & WithPushed & WithWater> & {
>>>>>>> origin/main
    ajar?: Ajar | null;
    beyond?: (door: Facing) => Facing | null;
  };

/**
 * A door the body opened, which is its own and no one else's: its wall, the
 * room its leaf swings into (`toward`, away from the body), the seconds since
 * it was opened, and how many of them had passed when it began to shut — null
 * while the body is still within reach of it.
 */
export type OpenDoor = Facing & {
  openFor: number;
  shutAt: number | null;
};

/** Seconds a leaf takes to swing open, and to swing shut. */
export const LEAF_SWING = 0.9;

/** How far a leaf swings open, in radians. */
export const OPEN_ANGLE = Math.PI / 2;

/** The angle `door`'s leaf has turned to: up to `OPEN_ANGLE`, then back to 0 once it shuts. */
export function leafAngle({ openFor, shutAt }: OpenDoor): number {
  const opened = (t: number) => OPEN_ANGLE * rise(t, 0, LEAF_SWING);
  if (shutAt === null) return opened(openFor);
  return opened(shutAt) * (1 - rise(openFor - shutAt, 0, LEAF_SWING));
}

const leafOf = (door: OpenDoor): Ajar => {
  const { n, x, y, isEast, toward } = door;
  return { n, x, y, isEast, toward, angle: leafAngle(door) };
};

/** The door a body holds open, which it walks through: null once it begins to shut. */
export const ajarOf = (door: OpenDoor | null): Ajar | null =>
  door?.shutAt === null ? leafOf(door) : null;

/** The door an eye sees open, and its leaf: until it has swung shut. */
export const swingingOf = (door: OpenDoor | null): Ajar | null =>
  door === null ? null : leafOf(door);

/**
 * The point `along` `wall` from its north or west end and `across` it east
 * or south, in the frame of `pose`'s room.
 */
export function onWall(
  { x, y }: Pose,
  wall: DoorWall,
  along: number,
  across: number,
): InRoom {
  const [u, v] = wall.isEast ? [1 + across, along] : [along, 1 + across];
  return { u: u + Number(wall.x - x), v: v + Number(wall.y - y) };
}

/** The middle of `wall`'s doorway on its line, in the frame of `pose`'s room. */
export const doorwayAt = (pose: Pose, wall: DoorWall): InRoom =>
  onWall(pose, wall, DOORWAY_CUT.middle, 0);

/**
 * The closed doors a body at `pose` could open with its hand: of its room's
 * four walls, every door it reaches and faces, each swinging away from it.
 */
export const doorsFaced = (pose: Pose, isDoor: Doors['isDoor']): OpenDoor[] =>
  wallsAround(pose)
    .filter((wall) => canReach(pose, doorwayAt(pose, wall)) && isDoor(wall))
    .map((wall) => ({ ...wall, openFor: 0, shutAt: null }));

/** How far the middle of `door`'s doorway is from a body at `pose`, in room sides. */
function awayFrom(pose: Pose, door: DoorWall): number {
  const { u, v } = doorwayAt(pose, door);
  return Math.hypot(u - pose.u, v - pose.v);
}

/** How near that is for a body in the doorway, or right at it. */
const IN_DOORWAY = 0.2;

/** `pushed` held open by the body from now on, its leaf where it has turned to. */
const caught = ({ angle, ...way }: Ajar): OpenDoor => ({
  ...way,
  openFor: LEAF_SWING * unsmooth(angle / OPEN_ANGLE),
  shutAt: null,
});

/**
 * The door a body at `pose` that had `door` has open: `pushed`, once it is in
 * that doorway, so it goes through what somebody else opened, which shuts
 * behind it as one it opened does. Its own stays where it is the same one and
 * no narrower.
 */
export function caughtAt(
  pose: Pose,
  door: OpenDoor | null,
  pushed: Ajar | null,
): OpenDoor | null {
  if (pushed === null || pushed.angle === 0 || pushed.n !== pose.n) return door;
  if (awayFrom(pose, pushed) > IN_DOORWAY) return door;
  const taken = caught(pushed);
  const isHeld = door?.shutAt === null && isSameWall(door, pushed);
  return isHeld && door.openFor >= taken.openFor ? door : taken;
}

/** `door` as the hand opens it: from where its leaf stands, if somebody else has `pushed` it. */
export const pressedOpen = (door: OpenDoor, pushed: Ajar | null): OpenDoor =>
  pushed !== null && pushed.angle > 0 && isSameWall(door, pushed)
    ? caught(pushed)
    : door;

/**
 * `door` `dt` seconds on, the body at `pose`: it begins to shut once the body
 * is out of its reach on either side, and is gone once shut, or as soon as
 * the body is on another floor.
 */
export function swung(door: OpenDoor, pose: Pose, dt: number): OpenDoor | null {
  if (pose.n !== door.n) return null;
  const openFor = door.openFor + dt;
  if (door.shutAt !== null) {
    return openFor - door.shutAt >= LEAF_SWING ? null : { ...door, openFor };
  }
  const isAway = awayFrom(pose, door) > HAND_REACH;
  return { ...door, openFor, shutAt: isAway ? openFor : null };
}

/**
 * `door` as the body still holds it among walls whose doors `isDoor` says:
 * begun to shut where its wall has stopped being a door, so it is no way
 * through.
 */
export function stillHeld(
  door: OpenDoor | null,
  isDoor: Doors['isDoor'] | undefined,
): OpenDoor | null {
  if (door?.shutAt !== null || isDoor === undefined || isDoor(door)) {
    return door;
  }
  return { ...door, shutAt: door.openFor };
}

/**
 * The body's door after a frame of `dt` seconds that left it at `pose`: the
 * one it had, swung on, unless the frame's press `opened` another, or the
 * same one again once it had begun to shut.
 */
export function doorAfter(
  door: OpenDoor | null,
  pose: Pose,
  opened: OpenDoor | null,
  dt: number,
): OpenDoor | null {
  const kept = door === null ? null : swung(door, pose, dt);
  const holding = kept !== null && kept.shutAt === null;
  return opened === null || (holding && isSameWall(kept, opened))
    ? kept
    : opened;
}

/** Whether `pose` stands in that room. */
export const isInRoom = (pose: Pose, { n, x, y }: Room): boolean =>
  pose.n === n && pose.x === x && pose.y === y;

/**
 * A body that stepped from `from` to `to` through `door`, a portal by
 * `beyond`, as it stands through the far portal instead, and that portal's
 * door, as open behind it as `door` was and swung the same way: null for any
 * other step.
 */
export function carriedThrough<Door extends Facing>(
  from: Pose,
  to: Pose,
  door: Door | null,
  beyond: Ways['beyond'],
): { pose: Pose; door: Door } | null {
  if (door === null || beyond === undefined) return null;
  const back = fromOtherSide(door);
  const gone = [door, back].find(
    (way) =>
      isInRoom(to, roomBeyond(way)) &&
      isInRoom(from, roomBeyond(fromOtherSide(way))),
  );
  const far = gone === undefined ? null : beyond(gone);
  if (gone === undefined || far === null) return null;
  const { n, x, y, isEast } = far;
  return { pose: carried(to, gone, far), door: { ...door, n, x, y, isEast } };
}

/** A body at its pose, and the door it opened, until that door has shut behind it. */
export type HoldingDoor = Posed & { door: OpenDoor | null };

/**
 * Whether the frame that left `from` and made a body with `door` open at
 * `pose` carried it through a portal to another floor: one to its own floor
 * leaves it where a floor's address still holds.
 */
export const isCarried = (from: Pose, { pose, door }: HoldingDoor): boolean =>
  door !== null && pose.n !== from.n;
