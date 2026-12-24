import type { Vec3 } from '@/gpu/shared/view';

import {
  type Doored,
  maze,
  mazeDoored,
  planted,
  type RolledMaze,
  type RolledTraits,
  type Setting,
  traits,
} from '@/cube/entities/world';

/** The shower running in a room at a moment, in seconds since the epoch: its water's foot, and when it stops. */
export type ShowerIn = (
  setting: Setting,
  n: number,
  now: number,
) => { foot: Vec3; until: number } | null;

/** What a being knows of the world it runs through: its walls and its water. */
export type Senses = {
  rolled: RolledMaze;
  walls: Doored;
  looks: RolledTraits;
  showerIn: ShowerIn;
  showerFloor: number;
};

/** A thing done by one that knows the world. */
export type WithSenses = { senses: Senses };

/** The planted world as a being knows it. */
export function sensed(showerIn: ShowerIn, showerFloor: number): Senses {
  const rolled = maze(planted.seed);
  return {
    rolled,
    walls: mazeDoored(rolled),
    looks: traits(planted.seed),
    showerIn,
    showerFloor,
  };
}
