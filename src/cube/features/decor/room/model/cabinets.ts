import type { Furnished } from '@/cube/entities/theme';
import type {
  Facet,
  InRoomOf,
  Setting,
  Vec3,
  WithQuads,
} from '@/cube/entities/world';

import { CABINETS } from '../../cabinet';
import { type Bounds, boundsOf, column } from '../../place';
import { findIn } from './find';
import { type Stood, stoodBesides, stoodIn } from './furnish';
import { penIn } from './pen';
import { isSlanted } from './stretch';

/** A cabinet a game is played at, in its room's frame. */
export type Cabinet = InRoomOf & {
  /** Which of its room's it is. */
  ordinal: number;
  /** What the game is seen on, its lower left corner first. */
  glass: Facet;
  /** The lit panel with the game's name, four times as wide as tall. */
  marquee: Facet;
  /** Where the stick and the button are, its near edge first. */
  panel: Facet;
  /** The strips on its sides printed as its marquee is. */
  bands: readonly [Facet, Facet];
};

/** What stands in a room, thing by thing too, and the cabinets among it. */
type Equipped = WithQuads & { things: readonly Stood[]; cabinets: Cabinet[] };

/**
 * How many of a hundred rooms hold a cabinet on a floor that is no arcade: a
 * long walk comes on one, and it is still something to stop at.
 */
const STRAYS = 2.5;

/** The floor that is a building's front hall, where no game would be let in. */
const FRONT_HALL = 1;

const isCabinet = (thing: Stood['thing']): boolean => thing in CABINETS;

/** How far round what lies for the taking a stray cabinet keeps, in room sides. */
const LYING_CLEAR = 0.08;

const columnRound = ([x, , z]: Vec3): Bounds =>
  column(x - LYING_CLEAR, z - LYING_CLEAR, x + LYING_CLEAR, z + LYING_CLEAR);

/** `quads`, a cabinet's by `CABINETS`, as the one numbered `nth` of its room. */
function cabinetOf({ quads }: Stood, nth: number): Cabinet {
  const [glass, marquee, panel, right, left] = quads;
  if (!glass || !marquee || !panel || !right || !left) {
    throw new Error('A cabinet lacks a face a machine is known by');
  }
  const { room } = glass;
  return { room, ordinal: nth, glass, marquee, panel, bands: [right, left] };
}

/** The cabinet standing by itself on a floor that has no others, if `setting`'s room is one of the few. */
function strayIn(
  setting: Setting,
  furnished: Furnished,
  things: readonly Stood[],
): Stood | null {
  const { room, isRestroom, isByTrack } = setting;
  if (room.n === FRONT_HALL || isRestroom || isByTrack) return null;
  const { decor } = furnished;
  if (decor.some(({ thing }) => isCabinet(thing))) return null;
  const find = findIn(setting, decor);
  const lying = [find, penIn(setting, find, furnished)];
  return stoodBesides(setting, 'arcade-cabinet', STRAYS / 100, [
    ...things.map(({ quads }) => boundsOf(quads, isSlanted(setting))),
    ...lying.flatMap((one) => (one === null ? [] : [columnRound(one.at)])),
  ]);
}

/**
 * `setting`'s room as `furnish` stands it, with the stray cabinet it may hold
 * besides, which moves nothing else in it, what lies for the taking included.
 */
export function equipped(setting: Setting, furnished: Furnished): Equipped {
  const things = stoodIn(setting, furnished.decor);
  const stray = strayIn(setting, furnished, things);
  const all = stray === null ? things : [...things, stray];
  return {
    quads: all.flatMap(({ quads }) => quads),
    things: all,
    cabinets: all
      .filter(({ thing }) => isCabinet(thing))
      .map((stood, nth) => cabinetOf(stood, nth)),
  };
}
