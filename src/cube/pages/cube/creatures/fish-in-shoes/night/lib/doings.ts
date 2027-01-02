import { ramp, smoothstep } from '@/scene/shared/lib/ease';

import type { DeedOf } from '../../../scene';

/** Seconds each thing it does takes, wherever it does it; its swim is whatever is left of a stay. */
export const DOING_TAKES = {
  /** A breath of what is in its own shoe, held up to its mouth. */
  sip: 9,
  /** A foot out of its shoe, to try the air of a room with a toe. */
  dip: 27,
  /** It treads on its own lace, and has to have its water back off the floor. */
  spill: 37,
  /** Over on its side, as fish lie. */
  flop: 21,
} as const;

/** What it does where it stands. */
export type Doing = keyof typeof DOING_TAKES | 'flood';

/** Something it does, `from` when `to` when in seconds since dusk. */
export type Deed = DeedOf<Doing>;

/** The least a flood is worth undoing its shoes for, in seconds. */
export const FLOOD_LEAST = 130;

/** How high the water of a flood stands, in room sides: past the eyes of whoever is in it, and short of the ceiling. */
export const FLOOD_BRIM = 0.415;

/**
 * The seconds of a flood at which the water begins to run and is as high as it
 * gets, and at which the fish lets go of the floor; and those before its end at
 * which it is over its shoes again, the water begins to go back into them, and
 * all of it is in.
 */
export const FLOODS = {
  runs: 25,
  full: 56,
  swims: 50,
  back: 53,
  ebbs: 50,
  dry: 19,
};

/** Seconds the water is a pool about its shoes, before it has the whole floor of the room and after. */
const POOLS = 5;

/** The water of a flood at an instant: how much of it is out of its shoes, 0 to 1, how wide it is spread about them as a pool, 0 to 1, and how high it stands in the room, in room sides. */
export type Flood = Record<'out' | 'spread' | 'level', number>;

/** The water `into` seconds of a flood that `lasts` so long. */
export function floodAt(into: number, lasts: number): Flood {
  const { runs, full, ebbs, dry } = FLOODS;
  const [from, to] = [into - runs, lasts - dry - into];
  const stands = (a: number, b: number): number =>
    Math.min(
      smoothstep(0, full - runs - a, from - a),
      smoothstep(0, ebbs - dry - b, to - b),
    );
  return {
    out: stands(0, 0),
    spread: Math.min(ramp(from, 0, POOLS), ramp(to, 0, POOLS)),
    level: FLOOD_BRIM * stands(POOLS, POOLS),
  };
}
