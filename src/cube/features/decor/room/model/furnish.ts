import { pick } from '@/kernel/shared/lib/collections';

import { scaled } from '@/gpu/shared/view';

import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import type { Box } from '@/cube/shared/cube-boundary';
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { type Furnishing, type Thing, THINGS } from '@/cube/shared/lib/thing';
import type { Quad, Setting, WithQuads } from '@/cube/entities/world';

import {
  type Bounds,
  boundsOf,
  carriedQuads,
  hangs,
  unhidden,
  yawed,
} from '../../place';
import { type RestroomThing, restroomThings } from '../../restroom';
import { RECIPES } from '../../things';
import { type Recipe, toolsFor } from '../../tools';
import {
  type Berth,
  type Berthed,
  filling,
  type Fronted,
  type Made,
  settled,
} from './berth';
import { partsOf } from './parts';

/** The most quads one thing is made of, and the things of one room together. */
export const MOST_QUADS = { thing: 60, room: 250 };

type Named = { thing: Thing | RestroomThing };

/** One thing of a room, in the room's frame. */
export type Stood = Named & WithQuads;

/** How far off a wall's face what backs onto it sits. */
const OFF_WALL = 0.002;

const unitRoll = roll.uniform(0, 1);

/**
 * A room's draws, under its grain: whether it holds one more of a thing than
 * the whole part of `perRoom`, then for each one how it looks, how it is
 * turned, how far off the wall it stands, and the places it is tried in.
 */
const Decor = roll.struct({
  thing: roll.over(
    roll.key(THINGS),
    roll.struct({
      extra: unitRoll,
      item: roll.over(
        roll.key({ i: roll.int }),
        roll.struct({
          look: roll.over(roll.key({ k: roll.int }), unitRoll),
          turn: roll.uniform(-1, 1),
          gap: unitRoll,
          spot: roll.over(
            roll.key({ t: roll.int }),
            roll.struct({ side: unitRoll, along: unitRoll, end: unitRoll }),
          ),
        }),
      ),
    }),
  ),
});

type Draw = ReturnType<
  ReturnType<Rolled<typeof Decor>['thing']['at']>['item']['at']
>;

function make(setting: Setting, recipe: Recipe, draw: Draw): Made {
  const built = recipe.build(toolsFor(setting.room), (k) =>
    draw.look.at({ k }),
  );
  const flush = recipe.gap === undefined && recipe.turn === undefined;
  const turn = yawed((recipe.turn ?? 0) * draw.turn);
  const [least, most] = recipe.gap ?? [0, 0];
  const as = (quads: Quad[]) => carriedQuads(quads, turn, turn);
  return {
    quads: as(unhidden(built, flush)),
    round: as(unhidden(built, false)),
    looksTo: turn([0, 0, 1]),
    off: OFF_WALL + (least + draw.gap * (most - least)) / ROOM_METRES,
  };
}

/**
 * What stands in `setting`'s room, in the room's frame: `perRoom` of each of
 * `decor` on average, against its closed walls and in its corners, clear of
 * each other and of `clearZones`, nothing hung where something stands; of a
 * restroom, `restroomThings` instead, and by a track nothing. The same setting
 * gives the same room.
 */
export const furnish = (
  setting: Setting,
  decor: Parameters<typeof furnished>[1],
): Quad[] => furnished(setting, decor).flat();

/** `furnish`'s room, thing by thing. */
export function furnished(
  setting: Setting,
  decor: readonly Furnishing[],
): Quad[][] {
  return stoodIn(setting, decor).map(({ quads }) => quads);
}

/**
 * Each thing of `furnish`'s room that stands on the floor, in the order they
 * were stood, as the solids it is built of, `partsOf` it, in the room's frame
 * in metres — east, up, south.
 */
export const standingParts = (
  setting: Setting,
  decor: readonly Furnishing[],
): Array<Named & { parts: Box[] }> =>
  stoodIn(setting, decor)
    .filter(({ quads }) => !hangs(boundsOf(quads)))
    .map(({ thing, quads }) => ({
      thing,
      parts: partsOf(quads).map(({ least, most }) => ({
        min: scaled([least[0], least[1], least[2]], ROOM_METRES),
        max: scaled([most[0], most[1], most[2]], ROOM_METRES),
      })),
    }));

/** `furnish`'s room as each thing was stood, by name: a restroom's own, whatever `decor` is. */
export function stoodIn(
  setting: Setting,
  decor: readonly Furnishing[],
): Stood[] {
<<<<<<< HEAD
  if (setting.isRestroom) return restroomThings(setting);
  if (setting.isByTrack) return [];
=======
  return setting.isRestroom
    ? restroomThings(setting)
    : frontedIn(setting, decor);
}

/** The same of a room that is no restroom, and where the front of each thing is. */
export function frontedIn(
  setting: Setting,
  decor: readonly Furnishing[],
): Array<Stood & Fronted> {
>>>>>>> origin/main
  const rolled = rollWith(Decor, pathHash(String(setting.grain)));
  const taken: Bounds[] = [];
  const filled = filling(setting, taken);
  const room: Array<Stood & Fronted> = [];
  let quads = 0;
  for (const { thing, perRoom } of decor) {
    const recipe = RECIPES[thing];
    const draws = rolled.thing.at(thing);
    const count = Math.floor(perRoom) + (draws.extra < perRoom % 1 ? 1 : 0);
    let last: Berth | null = null;
    for (let i = 0; i < count; i += 1) {
      const draw = draws.item.at({ i });
      const made = make(setting, recipe, draw);
      const most = recipe.islanded === true ? made.round : made.quads;
      if (quads + most.length > MOST_QUADS.room) continue;
      const placed: Berthed | null = settled(
        filled,
        { made, recipe, draw },
        recipe.rowed === true ? last : null,
      );
      if (placed === null) continue;
      last = placed;
      const { quads: own, front } = placed;
      taken.push(boundsOf(own, filled.isAslant));
      room.push({ thing, front, quads: own });
      quads += own.length;
    }
  }
  return room;
}

/**
 * One `thing` more in `setting`'s room, for a share of `chance` of the rooms,
 * clear of all that is `taken` there: null in the rest, and where it has no
 * place. It moves nothing `stoodIn` stands.
 */
export function stoodBesides(
  setting: Setting,
  thing: Thing,
  chance: number,
  taken: readonly Bounds[],
): Stood | null {
  const rolled = rollWith(Decor, pathHash(String(setting.grain)));
  const draws = rolled.thing.at(thing);
  if (draws.extra >= chance) return null;
  const recipe = { ...RECIPES[thing], islanded: false };
  const draw = draws.item.at({ i: 0 });
  const placed = settled(
    filling(setting, taken),
    { made: make(setting, recipe, draw), recipe, draw },
    null,
  );
  return placed === null ? null : { thing, ...pick(placed, 'quads') };
}
