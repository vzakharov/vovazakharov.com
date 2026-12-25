import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  type Quad,
  type Setting,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';

import { RECIPES } from '../config/recipes';
import {
  HUNG_THINGS,
  mopOf,
  pipesOf,
  sinksOf,
  urinalsOf,
} from '../config/restroom-fixtures';
import { shifted, stallsOf } from '../config/restroom-stalls';
import { against, carriedQuads, seen } from '../lib/carry';
import { toolsFor } from '../lib/tools';
import { type Fitted, restroomPlan } from './restroom-plan';
import type { Side } from './restroom-runs';

/** What a restroom is fitted with, by name. */
export type RestroomThing =
  | 'stalls'
  | 'sinks'
  | 'urinals'
  | 'mop'
  | 'pipes'
  | 'drain'
  | 'wet-floor-sign'
  | Fitted['as'];

/** How far before the sinks, in metres off their wall, the floor's drain is. */
const DRAINED = 0.7;

/** `setting`'s restroom as it is fitted, whatever its floor: the same for the same setting. */
export function restroomThings(
  setting: Setting,
): Array<{ thing: RestroomThing; quads: Quad[] }> {
  const tools = toolsFor(setting.room);
  const { bank, sinks, urinals, hung, pipes, mop, sign } =
    restroomPlan(setting);
  /** `quads` in the room's frame from the frame of the wall on `side`, in metres from its left end. */
  const onWall = (
    thing: RestroomThing,
    side: Side,
    quads: readonly Quad[],
    at = 0,
  ) => {
    const { point, direction } = against(side, at / ROOM_METRES, WALL_HALF);
    return {
      thing,
      quads: carriedQuads(seen(quads, true), point, direction),
    };
  };
  const drain = RECIPES.drain.build(tools, sinks.vary);
  return [
    onWall('stalls', bank.side, stallsOf(tools, bank)),
    onWall('sinks', sinks.side, sinksOf(tools, sinks)),
    onWall(
      'drain',
      sinks.side,
      shifted(drain, [0, 0, DRAINED]),
      (sinks.from + sinks.to) / 2,
    ),
    ...(urinals === null
      ? []
      : [onWall('urinals', urinals.side, urinalsOf(tools, urinals))]),
    ...hung.map(({ as, side, at, vary }) =>
      onWall(as, side, HUNG_THINGS[as](tools, vary), at),
    ),
    ...(pipes === null
      ? []
      : [onWall('pipes', bank.side, pipesOf(tools, bank, pipes.vary))]),
    ...(mop === null
      ? []
      : [onWall('mop', mop.side, mopOf(tools, mop.vary), mop.at)]),
    ...(sign === null
      ? []
      : [
          {
            thing: 'wet-floor-sign' as const,
            quads: shifted(
              shifted(
                seen(RECIPES['wet-floor-sign'].build(tools, sign.vary), false),
                [0, 0, -0.2],
              ),
              [sign.at[0], 0, sign.at[1]],
              2 * Math.PI * sign.turn,
            ),
          },
        ]),
  ];
}

/** How high up a stall's door the middle of a sheet hangs, in room sides: 1.45 m. */
const HUNG_AT = 0.29;

/** Where a drawing hangs, and how high its middle is, in room sides. */
export type PinSpot = WallMounted & { hungAt: number };

/**
 * Where a drawing hangs in `setting`'s restroom, on the outside of the one
 * stall door that is always shut; null in any other room. `at` is on the
 * door's own face, no wall's thickness left to add, `facing` straight out of
 * the stall into the room, and `hungAt` is the height of the sheet's middle,
 * in room sides. Round it an A4 sheet's worth of door is bare, and the floor
 * before it is clear.
 */
export function pinSpotIn(setting: Setting): PinSpot | null {
  if (!setting.isRestroom) return null;
  const { bank } = restroomPlan(setting);
  const { side, door } = bank.pinned;
  const { point, direction } = against(side, 0, WALL_HALF);
  const [u, , v] = point([door.at / ROOM_METRES, 0, bank.deep / ROOM_METRES]);
  const [east, , south] = direction([0, 0, 1]);
  return { at: { u, v }, facing: { u: east, v: south }, hungAt: HUNG_AT };
}
