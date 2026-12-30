import type { Vec3 } from '@/gpu/shared/view';

import {
  boughtFirst,
  type Laid,
  maze,
  mazeDoored,
  planted,
  type RolledMaze,
  type RolledTraits,
  type Setting,
  traits,
  type TurnOf,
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
  walls: Laid;
  looks: RolledTraits;
  showerIn: ShowerIn;
  showerFloor: number;
};

/** A thing done by one that knows the world. */
export type WithSenses = { senses: Senses };

/** The planted world as a being knows it. */
export function sensed(showerIn: ShowerIn, showerFloor: number): Senses {
  const rolled = maze(planted);
  return {
    rolled,
    walls: mazeDoored(rolled),
    looks: traits(planted.seed),
    showerIn,
    showerFloor,
  };
}

/** `senses` with each corner whose it is by the rooms bought. Made once for a world's life, so `turnOf` answers by what is sold at each call. */
export function amongBought(senses: Senses, turnOf: TurnOf): Senses {
  const { walls } = senses;
  const slants = boughtFirst(walls.slants, turnOf);
  return { ...senses, walls: { ...walls, slants } };
}
