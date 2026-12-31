import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { restroomScheme } from '@/cube/entities/theme';
import {
  arrivedOn,
  boardFacets,
  type Facet,
  type HungFlat,
  type InRoom,
  type Placed,
  type Pose,
  type Quad,
  type Room,
  type Setting,
  SHEET_SIZE,
  WALL_HALF,
  type WallMounted,
  type WithQuads,
} from '@/cube/entities/world';

import { clockCase } from '../../clock';
import { againstWall, type Bounds, unhidden } from '../../place';
import { RECIPES } from '../../things';
import { shifted, toolsFor } from '../../tools';
import { HUNG_RECIPES, mopOf, pipesOf, urinalsOf } from '../config/fixtures';
import { sinksOf } from '../config/sinks';
import { stallsOf } from '../config/stalls';
import type { HungThing } from './draws';
import { restroomPlan } from './plan';
import { footprint, hungOn, midwayOf, type OnWall } from './runs';

/** What a restroom is fitted with, by name. */
export type RestroomThing =
  | 'stalls'
  | 'sinks'
  | 'urinals'
  | 'mop'
  | 'pipes'
  | 'clock'
  | 'drain'
  | 'wet-floor-sign'
  | HungThing;

/** How far before the sinks, in metres off their wall, the floor's drain is. */
export const DRAINED = 0.7;

type Fitting = WithQuads & { thing: RestroomThing };

/** `setting`'s restroom as it is fitted, whatever its floor: the same for the same setting. */
export function restroomThings(setting: Setting): Fitting[] {
  const tools = toolsFor(setting.room);
  const { stalls, counter } = restroomScheme(setting.grain);
  const { bank, sinks, urinals, clock, hung, pipes, mop, sign } =
    restroomPlan(setting);
  const onWall = (
    thing: RestroomThing,
    on: OnWall,
    quads: readonly Quad[],
    along?: number,
  ): Fitting => ({ thing, quads: hungOn(on, quads, along) });
  const drain = RECIPES.drain.build(tools, sinks.vary);
  return [
    onWall('stalls', bank, stallsOf(tools, bank, stalls)),
    onWall('sinks', sinks, sinksOf(tools, sinks, counter)),
    onWall('drain', sinks, shifted(drain, [0, 0, DRAINED]), midwayOf(sinks)),
    ...(urinals === null
      ? []
      : [onWall('urinals', urinals, urinalsOf(tools, urinals, stalls[0]))]),
    onWall('clock', clock, clockCase(tools, clock), clock.midway),
    ...hung.map(({ as, vary, ...on }) =>
      onWall(as, on, HUNG_RECIPES[as](tools, vary), on.midway),
    ),
    ...(pipes === null
      ? []
      : [onWall('pipes', bank, pipesOf(tools, bank, pipes.vary))]),
    ...(mop === null
      ? []
      : [onWall('mop', mop, mopOf(tools, mop.vary), mop.midway)]),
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

/** How far from the place for a drawing whoever is brought before it stands, in room sides: a metre, well within reach of it. */
const BROUGHT_WITHIN = 0.2;

/** A whole body brought into the stall of `room` that `spot` is in, looking at the place for a drawing. */
export const arrivedInStall = (room: Room, { at, facing }: PinSpot): Pose => ({
  ...arrivedOn(room.n),
  ...room,
  u: at.u + facing.u * BROUGHT_WITHIN,
  v: at.v + facing.v * BROUGHT_WITHIN,
  yaw: Math.atan2(-facing.v, -facing.u),
});

/** A sheet of paper hung at `spot` of `room`, which is placed at `place` in the eye's frame. */
export const pinnedFacets = (
  { at, facing, hungAt }: PinSpot,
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
    { width: SHEET_SIZE.wide, height: SHEET_SIZE.long, hungAt },
    room,
    place,
  );

/** Whether a body whose foot is at `[u, v]` of the restroom `spot` is in stands in its stall. */
export const isInStall = (
  { stall: { least, most } }: PinSpot,
  { u, v }: InRoom,
): boolean => u >= least[0] && u <= most[0] && v >= least[2] && v <= most[2];
