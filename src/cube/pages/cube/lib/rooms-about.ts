import {
  type HoleOf,
  holesOf,
  type Laid,
  opens,
  planted,
  type Quarter,
  type Room,
  type Sight,
  slabRooms,
  stepped,
  STEPS,
  under,
  type View,
  wallAcross,
  withBelow,
} from '@/cube/entities/world';

/** `seen` of the planted world from floor `n` with what its holes show of the floor below, and the hole of each room of it. */
export async function throughHoles(
  seen: Sight,
  n: number,
): Promise<{ view: View; holeOf: HoleOf }> {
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
  const ways = STEPS.filter(
    (step) => opens(walls, room, step) || walls.isDoor(wallAcross(room, step)),
  );
  return [
    ...ways.map((step) => stepped(room, step)),
    ...(hole === null ? [] : [under(room, hole)]),
  ];
}
