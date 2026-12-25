import {
  type InRoomOf,
  opens,
  placed,
  type Pose,
  type Room,
  type Step,
  stepped,
  STEPS,
  type Walls,
} from '@/cube/entities/world';
import { bearingOf, type Bearings, type Reach } from '@/cube/features/sound';

/** A point of a room, in the room's own frame: `up` from its floor. */
export type Spot = InRoomOf & {
  at: readonly [u: number, up: number, v: number];
};

/** Where a spot is for an ear: its bearing on the level, and from the head. */
type Heard = Bearings & {
  from: ReturnType<typeof bearingOf>;
  /** The side of a room of the spot's floor, in the ear's own. */
  sideThere: number;
};

/** Where `spot` is for the ear at `ear`, which may look up or down. */
export function heardAt(ear: Pose, { room, at }: Spot): Heard {
  const {
    origin: [east, slab, south],
    roomSide,
  } = placed(ear, room);
  const u = east + at[0] * roomSide;
  const v = south + at[2] * roomSide;
  const from = bearingOf(ear, ear.yaw, { u, v });
  const height = slab + at[1] * roomSide - ear.eyeAbove;
  // Web Audio looks along negative Z, with X right and Y up.
  const forward =
    (u - ear.u) * Math.cos(ear.yaw) + (v - ear.v) * Math.sin(ear.yaw);
  const tilt = Math.sin(ear.elevation);
  const level = Math.cos(ear.elevation);
  return {
    from,
    sideThere: roomSide,
    sidesOff: Math.hypot(from.roomsAway, height),
    position: [
      from.rightward * from.roomsAway,
      height * level - forward * tilt,
      -forward * level - height * tilt,
    ],
  };
}

/** The shares of a line at which it leaves one column, or row, for the next. */
const crossings = (from: number, to: number, [up, down]: [Step, Step]) => {
  const rising = to > from;
  const count = Math.abs(Math.floor(to) - Math.floor(from));
  const first = Math.floor(from) + (rising ? 1 : 0);
  return Array.from({ length: count }, (_, n) => ({
    share: (first + (rising ? n : -n) - from) / (to - from),
    step: rising ? up : down,
  }));
};

/**
 * How many shut walls of the ear's floor a straight line from `ear` to
 * `(u, v)`, in the frame of the ear's room, goes through.
 */
export function wallsBetween(
  walls: Walls,
  ear: Pose,
  u: number,
  v: number,
): number {
  const [east, south, west, north] = STEPS;
  const { n, x, y } = ear;
  let room: Room = { n, x, y };
  let shut = 0;
  for (const { step } of [
    ...crossings(ear.u, u, [east, west]),
    ...crossings(ear.v, v, [south, north]),
  ].toSorted((a, b) => a.share - b.share)) {
    if (!opens(walls, room, step)) shut += 1;
    room = stepped(room, step);
  }
  return shut;
}

/** How `spot` reaches the ear: a floor away, through the slab between alone. */
export function reachOf(walls: Walls, ear: Pose, spot: Spot): Reach {
  const { position, sidesOff } = heardAt(ear, spot);
  const { room, at } = spot;
  return {
    position,
    sidesOff,
    walls:
      room.n === ear.n
        ? wallsBetween(
            walls,
            ear,
            Number(room.x - ear.x) + at[0],
            Number(room.y - ear.y) + at[2],
          )
        : Math.abs(room.n - ear.n),
  };
}
