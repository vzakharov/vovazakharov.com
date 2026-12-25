import type { Sized } from '@/kernel/shared/typings';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { restroomScheme } from '@/cube/entities/theme';
import {
  boardFacets,
  type Facet,
  type HungFlat,
  type InRoom,
  type Placed,
  type Quad,
  type Room,
  type Setting,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';

import {
  againstWall,
  type Bounds,
  carriedQuads,
  unhidden,
  type WithQuads,
} from '../../place';
import { RECIPES } from '../../things';
import { toolsFor } from '../../tools';
import { shifted } from '../config/finish';
import {
  HUNG_RECIPES,
  mopOf,
  pipesOf,
  sinksOf,
  urinalsOf,
} from '../config/fixtures';
import { stallsOf } from '../config/stalls';
import type { HungThing } from './draws';
import { restroomPlan } from './plan';
import { footprint, midwayOf, type RoomSide } from './runs';

/** What a restroom is fitted with, by name. */
export type RestroomThing =
  | 'stalls'
  | 'sinks'
  | 'urinals'
  | 'mop'
  | 'pipes'
  | 'drain'
  | 'wet-floor-sign'
  | HungThing;

/** How far before the sinks, in metres off their wall, the floor's drain is. */
const DRAINED = 0.7;

type Fitting = WithQuads & { thing: RestroomThing };

/** `setting`'s restroom as it is fitted, whatever its floor: the same for the same setting. */
export function restroomThings(setting: Setting): Fitting[] {
  const tools = toolsFor(setting.room);
  const { stalls, counter } = restroomScheme(setting.grain);
  const { bank, sinks, urinals, hung, pipes, mop, sign } =
    restroomPlan(setting);
  /** `quads` in the room's frame from `wall`'s, `along` it in metres from its left end. */
  const onWall = (
    thing: RestroomThing,
    wall: RoomSide,
    quads: readonly Quad[],
    along = 0,
  ): Fitting => {
    const { point, direction } = againstWall(
      wall,
      along / ROOM_METRES,
      WALL_HALF,
    );
    return {
      thing,
      quads: carriedQuads(unhidden(quads, true), point, direction),
    };
  };
  const drain = RECIPES.drain.build(tools, sinks.vary);
  return [
    onWall('stalls', bank.wall, stallsOf(tools, bank, stalls)),
    onWall('sinks', sinks.wall, sinksOf(tools, sinks, counter)),
    onWall(
      'drain',
      sinks.wall,
      shifted(drain, [0, 0, DRAINED]),
      midwayOf(sinks),
    ),
    ...(urinals === null
      ? []
      : [
          onWall('urinals', urinals.wall, urinalsOf(tools, urinals, stalls[0])),
        ]),
    ...hung.map(({ as, wall, midway, vary }) =>
      onWall(as, wall, HUNG_RECIPES[as](tools, vary), midway),
    ),
    ...(pipes === null
      ? []
      : [onWall('pipes', bank.wall, pipesOf(tools, bank, pipes.vary))]),
    ...(mop === null
      ? []
      : [onWall('mop', mop.wall, mopOf(tools, mop.vary), mop.midway)]),
    ...(sign === null
      ? []
      : [
          {
            thing: 'wet-floor-sign' as const,
            quads: shifted(
              shifted(
                unhidden(
                  RECIPES['wet-floor-sign'].build(tools, sign.vary),
                  false,
                ),
                [0, 0, -0.2],
              ),
              [sign.at[0], 0, sign.at[1]],
              2 * Math.PI * sign.turn,
            ),
          },
        ]),
  ];
}

/** How high the middle of a sheet hangs, in room sides: 1.45 m. */
const EYE_LEVEL = 0.29;

/** Where a drawing hangs, how high its middle is, in room sides, and the `stall` that is in. */
export type PinSpot = WallMounted & HungFlat & { stall: Bounds };

/**
 * Where a drawing hangs in `setting`'s restroom: in a stall whose door always
 * stands wide, on the tiles straight across from its way in, so that it is
 * seen from the room too; null in any other room. `at` is on the tiles, the
 * wall's half-thickness included, and `facing` straight out of the wall
 * towards the stall's door.
 */
export function pinSpotIn(setting: Setting): PinSpot | null {
  if (!setting.isRestroom) return null;
  const { bank } = restroomPlan(setting);
  const stall = bank.stalls.find(({ isForDrawing }) => isForDrawing);
  if (stall === undefined) throw new Error('No stall for a drawing');
  const { point, direction } = againstWall(
    bank.wall,
    stall.door.midway / ROOM_METRES,
    WALL_HALF,
  );
  const [u, , v] = point([0, 0, 0]);
  const [east, , south] = direction([0, 0, 1]);
  return {
    at: { u, v },
    facing: { u: east, v: south },
    hungAt: EYE_LEVEL,
    stall: footprint(stall, bank.deep),
  };
}

/**
 * A sheet of `sized` room sides hung at `spot` of `room`, which is placed at
 * `place` in the eye's frame.
 */
export const pinnedFacets = (
  { at, facing, hungAt }: PinSpot,
  sized: Sized,
  room: Room,
  place: Placed,
): Facet[] =>
  boardFacets(
    {
      // The spot is on the wall's face, and a board stands off its middle.
      at: { u: at.u - facing.u * WALL_HALF, v: at.v - facing.v * WALL_HALF },
      facing,
      onPost: false,
    },
    { ...sized, hungAt },
    room,
    place,
  );

/** Whether a body whose foot is at `[u, v]` of the restroom `spot` is in stands in its stall. */
export const isInStall = (
  { stall: { least, most } }: PinSpot,
  { u, v }: InRoom,
): boolean => u >= least[0] && u <= most[0] && v >= least[2] && v <= most[2];
