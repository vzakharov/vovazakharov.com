import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import type { Furnishing } from '@/cube/shared/lib/thing';
import type { Furnished } from '@/cube/entities/theme';
import {
  type Find,
  inkOf,
  lyingAt,
  type LyingPen,
  matchboxQuads,
  minus,
  PEN_SHAPES,
  type Quad,
  type Setting,
} from '@/cube/entities/world';

import {
  floorUnder,
  isBareFloor,
  isThere,
  laidOn,
  LEFT_ON,
  pointOn,
  SPOTS,
  SPOTS_TRIED,
  type Top,
  topsUp,
} from './find';
import { type Stood, stoodIn } from './furnish';

/**
 * The pens left in a kind of place, a kind as many times as it is likelier than
 * one named once, and how many rooms with such a place there are to one with a
 * pen there.
 */
type Leaving = { kinds: readonly PenKind[]; oneIn: number };

/** Each kind of pen as many times over as `shares` has it. */
const often = (shares: Partial<Record<PenKind, number>>): PenKind[] =>
  PEN_KINDS.flatMap((kind) =>
    Array.from({ length: shares[kind] ?? 0 }, () => kind),
  );

/** How many rooms with somewhere to write there are to one with a pen there. */
const BY_WRITING = 7;

/** And how many with anything else one may put a pen down on: five times as many. */
const ANYWHERE = 5 * BY_WRITING;

/** And how many with a mirror: few have made their face up here, and one floor is all bathrooms. */
const BY_MIRRORS = 100;

/** How wide a top is at the least for a pen to be put down on it: any of them can be, with as much again to spare. */
const NARROWEST =
  2 * Math.max(...Object.values(PEN_SHAPES).map(({ wide }) => wide));

/**
 * What somebody writes at, or makes their face up at, and with what. Every kind
 * of pen costs the same, so these odds are set, beside those of what is `LOST`
 * and the kinds `strewn` on some floors, to have all of them about as common
 * over the whole cube, except for the lipstick, which is a rarity.
 */
const WRITTEN_AT: Partial<Record<Stood['thing'], Leaving>> = {
  desk: { kinds: often({ ballpoint: 3, pencil: 2 }), oneIn: BY_WRITING },
  'lab-bench': {
    kinds: often({ ballpoint: 3, pencil: 2, marker: 2 }),
    oneIn: BY_WRITING,
  },
  whiteboard: { kinds: ['marker'], oneIn: 3 },
  mirror: { kinds: ['lipstick'], oneIn: BY_MIRRORS },
  sinks: { kinds: ['lipstick'], oneIn: BY_MIRRORS },
};

/** What pens are lost anywhere else. */
const LOST = often({
  ballpoint: 6,
  marker: 6,
  pencil: 6,
  crayon: 5,
  lipstick: 1,
});

const Rolls = roll.struct({
  pen: roll.struct({
    here: roll.uniform(0, 1),
    kind: roll.uniform(0, 1),
    ink: roll.uniform(0, 1),
    spot: SPOTS,
  }),
});

/** `top` with `find` on it, which nothing else may lie on or under. */
const occupied = (find: Find | null, top: Top): Top =>
  find === null
    ? top
    : {
        ...top,
        thing: [
          ...top.thing,
          // As a matchbox even where it is a match, which takes up less.
          ...matchboxQuads(lyingAt({ ...find, as: 'matchbox' }), 1, find.room, {
            paper: 0,
            prints: [],
          }),
        ],
      };

/**
 * The things of `setting`'s room, stood with `decor`, that a pen of `kind` is
 * left on by whoever wrote there, each as the tops of it one may lie on beside
 * `find`, what else lies in the room for the taking.
 */
export const writtenAt = (
  setting: Setting,
  kind: PenKind,
  find: Find | null,
  decor: readonly Furnishing[],
): Top[][] =>
  stoodIn(setting, decor)
    .filter(({ thing }) => WRITTEN_AT[thing]?.kinds.includes(kind) ?? false)
    .map((desk) => topsUp(desk, NARROWEST).map((top) => occupied(find, top)));

/** How many of its lengths deep a top is where a pen may lie any way on it. */
const ROOMY = 1.5;

/**
 * Which way a pen as `long` as that lies on `quad`: any, as `yaw` has it, or
 * one of the two along it where it is too narrow for the rest, as a tray is and
 * the shelf under a mirror.
 */
function wayOn(
  { corners: [a, b, c] }: Quad,
  long: number,
  yaw: number,
): number {
  const [across, along] = [minus(b, a), minus(c, b)];
  const isAcross = Math.hypot(...across) > Math.hypot(...along);
  const [longer, shorter] = isAcross ? [across, along] : [along, across];
  if (Math.hypot(...shorter) > ROOMY * long) return yaw;
  return Math.atan2(longer[2], longer[0]) + (yaw < Math.PI ? 0 : Math.PI);
}

/**
 * The pen rolled for `setting`'s room, furnished as `furnished`, beside `find`,
 * what else lies there for the taking; null in nearly every room. It lies where
 * somebody wrote with one of its kind or, far more rarely, on anything a find
 * is left on: there it is of any kind, or of those `strewn` about the floor,
 * which lie under one's feet as well. Whether it has been taken is the world's
 * to know.
 */
export function penIn(
  setting: Setting,
  find: Find | null,
  { decor, strewn = [] }: Furnished,
): LyingPen | null {
  const { pen } = rollWith(Rolls, pathHash(String(setting.grain)));
  const lost = strewn.length === 0 ? LOST : strewn;
  const leftAt = (thing: Stood['thing']): readonly PenKind[] => {
    const { kinds, oneIn } = WRITTEN_AT[thing] ?? {
      kinds: LEFT_ON.has(thing) ? lost : [],
      oneIn: ANYWHERE,
    };
    return isThere(pen.here, oneIn, setting) ? kinds : [];
  };
  const isLost = isThere(pen.here, ANYWHERE, setting);
  // Standing a room's things is most of the work, and few rooms have any need of it.
  const named: ReadonlyArray<Stood['thing']> = setting.isRestroom
    ? ['sinks']
    : decor.map(({ thing }) => thing);
  if (!isLost && !named.some((thing) => leftAt(thing).length > 0)) return null;
  const things = stoodIn(setting, decor);
  const all = things.flatMap(({ quads }) => quads);
  const places = [
    ...things.flatMap((thing) =>
      topsUp(thing, NARROWEST).map((top) => ({
        top,
        kinds: leftAt(thing.thing),
      })),
    ),
    { top: floorUnder(setting, all), kinds: isLost ? strewn : [] },
  ].filter(({ kinds }) => kinds.length > 0);
  for (let t = 0; t < SPOTS_TRIED; t += 1) {
    const spot = pen.spot.at({ t });
    const { top, kinds = [] } =
      places[Math.floor(spot.top * places.length)] ?? {};
    const kind = kinds[Math.floor(pen.kind * kinds.length)];
    if (top === undefined || kind === undefined) return null;
    const at = pointOn(top.quad, spot.across, spot.along);
    if (!isBareFloor(setting, at)) continue;
    const shape = PEN_SHAPES[kind];
    const yaw = wayOn(top.quad, shape.long, spot.yaw);
    const place = laidOn(occupied(find, top), shape, at, yaw);
    if (place === null) continue;
    return {
      ...pick(setting, 'room'),
      ...place,
      as: 'pen',
      kind,
      ink: inkOf(kind, pen.ink),
    };
  }
  return null;
}
