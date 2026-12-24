/** How the player's body goes over a floor, through its doors and its portals. */
import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  type DoorWall,
  type Eastward,
  type Facing,
  farSideOf,
  fromOtherSide,
  isPortal,
  type Posed,
} from '@/cube/entities/world';
import {
  carriedThrough,
  doorwayAt,
  walk,
} from '@/cube/features/player/index.node-safe';

import { senses } from '../lib/simulated';

/** Whether one goes at a run. */
export type Running = { isRunning: boolean };

/** Where a player is headed, 0 to 1 each way, whether at a run, and where they look, null for the way they go. */
export type Steer = Eastward & Running & { looks: number | null };

/** A body where it stands, and the door it holds open. */
export type Body = Posed & { door: Facing | null };

/** Room sides from the middle of a doorway at which a body pushes its door, and from which it lets it go. */
const DOOR = { opens: 0.3, shuts: 0.7 } as const;
/** How far to the side of a doorway's middle a body that walks at its wall still finds it. */
const BESIDE = 0.4;

/** Whether `wall` is a portal that leads nowhere at `now`, which this page keeps shut. */
export const isShutPortal = (wall: DoorWall, now: number): boolean =>
  isPortal(wall) && farSideOf({ ...wall, toward: 1 }, now) === null;

/** Where `door` leads at `now`, null for the room behind it. A portal that shut around a body turns it back. */
const beyondAt = (door: Facing, now: number): Facing | null =>
  farSideOf(door, now) ?? (isPortal(door) ? fromOtherSide(door) : null);

/** The door a body at `pose` pushes as it goes `east` and `south`, swung away from it, and the way it goes to be through it. */
function pushedAt(
  { n, x, y, u, v }: Body['pose'],
  steer: Steer,
  now: number,
): { door: Facing; goes: Steer } | null {
  const { east, south } = steer;
  const [out, back] = [1, -1] as const;
  const sides = [
    { off: 1 - u, along: v, goes: east, x, y, isEast: true, toward: out },
    { off: u, along: v, goes: -east, x: x - 1n, y, isEast: true, toward: back },
    { off: 1 - v, along: u, goes: south, x, y, isEast: false, toward: out },
    {
      off: v,
      along: u,
      goes: -south,
      x,
      y: y - 1n,
      isEast: false,
      toward: back,
    },
  ];
  for (const { off, along, goes, ...wall } of sides) {
    const isAt =
      off < DOOR.opens &&
      goes > 0.5 &&
      Math.abs(along - DOORWAY_CUT.middle) < BESIDE;
    const door = { n, ...wall };
    if (!isAt || !senses.walls.isDoor(door) || isShutPortal(door, now))
      continue;
    const aside = Math.max(-1, Math.min(1, 20 * (DOORWAY_CUT.middle - along)));
    const straight = door.isEast ? { south: aside } : { east: aside };
    return { door, goes: { ...steer, ...straight } };
  }
  return null;
}

/** `body` after `seconds` of going as `steer` says, at `now`: out of the far portal where it went through one. */
export function strode(
  body: Body,
  steer: Steer,
  seconds: number,
  now: number,
): Body {
  let { pose, door } = body;
  if (steer.looks !== null) pose = { ...pose, yaw: steer.looks };
  if (Math.hypot(steer.east, steer.south) > 0.05) {
    const pushes = pushedAt(pose, steer, now);
    const { east, south, isRunning } = pushes?.goes ?? steer;
    const pace = isRunning ? RUN_SPEED : WALK_SPEED;
    const step = (pace * seconds) / Math.max(1, Math.hypot(east, south));
    door = pushes?.door ?? door;
    const from = { ...pose, yaw: steer.looks ?? Math.atan2(south, east) };
    pose = walk(from, east * step, south * step, {
      ...senses.walls,
      ajar: door === null ? null : { ...door, angle: Math.PI / 2 },
    });
    const through = carriedThrough(from, pose, door, (gone) =>
      beyondAt(gone, now),
    );
    if (through !== null) ({ pose, door } = through);
  }
  if (door === null) return { pose, door };
  const { u, v } = doorwayAt(pose, door);
  const isLeft = Math.hypot(u - pose.u, v - pose.v) > DOOR.shuts;
  return { pose, door: isLeft ? null : door };
}
