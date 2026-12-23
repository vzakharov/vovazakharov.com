import type { Vec3 } from '@/gpu/shared/view';

import {
  type Doored,
  holeQuarter,
  type InQuarter,
  type InRoomOf,
  maze,
  mazeDoored,
  planted,
  PORTALS,
  type RolledMaze,
  type RolledTraits,
  type Setting,
  traits,
} from '@/cube/entities/world';

/** The room a floor's hole is in, and the quarter of it. */
export type Hole = InRoomOf & InQuarter;

/** The holes of the floors over the first with portals, by floor. */
export type ShallowHoles = ReadonlyMap<number, Hole>;

/** The hole of floor `n`, every room of the floor asked for it. */
async function holeOn(n: number): Promise<Hole> {
  const across = 2 ** (n - 1);
  const rooms = Array.from({ length: across ** 2 }, (_, at) => ({
    n,
    x: BigInt(at % across),
    y: BigInt(Math.floor(at / across)),
  }));
  const quarters = await Promise.all(
    rooms.map(async (room) => holeQuarter(planted, n, room.x, room.y)),
  );
  const at = quarters.findIndex((quarter) => quarter !== null);
  const [room, quarter] = [rooms[at], quarters[at]];
  if (room === undefined || quarter === undefined || quarter === null) {
    throw new Error(`Floor ${n} has no hole`);
  }
  return { room, quarter };
}

/**
 * Finds the holes a being climbs and drops by where no portal is: 341 rooms
 * asked once, some 70 ms, after which nothing is asked of a hole again.
 */
export async function shallowHoles(): Promise<ShallowHoles> {
  const floors = Array.from({ length: PORTALS.first - 1 }, (_, at) => at + 1);
  return new Map(
    await Promise.all(floors.map(async (n) => [n, await holeOn(n)] as const)),
  );
}

/** The shower running in a room at a moment, in seconds since the epoch: its water's foot, and when it stops. */
export type ShowerIn = (
  setting: Setting,
  n: number,
  now: number,
) => { foot: Vec3; until: number } | null;

/** What a being knows of the world it runs through: its walls, its holes, its water. */
export type Senses = {
  rolled: RolledMaze;
  walls: Doored;
  looks: RolledTraits;
  holes: ShallowHoles;
  showerIn: ShowerIn;
  showerFloor: number;
};

/** A thing done by one that knows the world. */
export type WithSenses = { senses: Senses };

/** The planted world as a being knows it. */
export async function sensed(
  showerIn: ShowerIn,
  showerFloor: number,
): Promise<Senses> {
  const rolled = maze(planted.seed);
  return {
    rolled,
    walls: mazeDoored(rolled),
    looks: traits(planted.seed),
    holes: await shallowHoles(),
    showerIn,
    showerFloor,
  };
}
