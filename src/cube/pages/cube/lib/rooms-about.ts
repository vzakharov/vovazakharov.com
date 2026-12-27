import {
  type HoleOf,
  holesOf,
  type Laid,
  opens,
  planted,
  type Quarter,
  type Room,
  roomBeyond,
  type Sight,
  slabRooms,
  STEPS,
  under,
  type View,
  wallsAround,
  withBelow,
} from '@/cube/entities/world';

/** What an eye sees, and the hole of each room of it. */
type Holed = { view: View; holeOf: HoleOf };

/** `seen` of the planted world from floor `n` with what its holes show of the floor below. */
export async function throughHoles(seen: Sight, n: number): Promise<Holed> {
  const holeAbove = await holesOf(planted, slabRooms(seen));
  const view = withBelow(seen, holeAbove);
  const holeBelow = await holesOf(planted, view.below);
  return {
    view,
    holeOf: (room) => (room.n > n ? holeBelow(room) : holeAbove(room)),
  };
}

/**
 * The rooms a body in `room`, whose hole is in `hole`, may be in next: past
 * each of its sides with no wall or with a door, and under the hole.
 */
export function roomsNext(
  walls: Laid,
  room: Room,
  hole: Quarter | null,
): Room[] {
  const around = wallsAround(room);
  return [
    ...STEPS.flatMap((step, side) => {
      const wall = around[side];
      const isWay =
        wall !== undefined && (opens(walls, room, step) || walls.isDoor(wall));
      return isWay ? [roomBeyond(wall)] : [];
    }),
    ...(hole === null ? [] : [under(room, hole)]),
  ];
}
