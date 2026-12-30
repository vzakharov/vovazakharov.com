import type { InRoom, Setting, WallMounted } from '@/cube/entities/world';
import { fittedIn } from '@/cube/features/decor';

import { facingYaw, type Floor, reaching } from '../../../roam';
import type { Mark, Pair } from '../../figure';
import {
  type Chanced,
  type NumberName,
  type Piece,
  REPERTOIRE,
  TAP_EVERY,
} from '../../numbers';
import { type Frame, markIn } from './frame';
import { asBoth, type Both, groundsIn, SIZES } from './sizes';

/** A number as it is to be danced: which, for how many beats, by what chances, and how much of the night is spent. */
export type Danced = Chanced & { name: NumberName; counts: number };

/** Both of them `beat` beats into a number, where that was made. */
export function dancedAt(
  { name, counts, throws, nightSpent }: Danced,
  beat: number,
) {
  const { number } = REPERTOIRE[name];
  return number({
    sec: beat * TAP_EVERY,
    outOf: counts * TAP_EVERY,
    throws,
    nightSpent,
  });
}

/** How many instants of a number are looked at for where that would lead them. */
const LOOKS = 48;

/** Higher than this over the floor, or as far in at a stall's door, the feet are where only the number knows, in room sides. */
const OFF_FLOOR = 0.03;

const isAfoot = ({ feet }: Pair, { at, about }: Piece): boolean =>
  feet.up < OFF_FLOOR &&
  (at !== 'stall' ||
    (feet.u - about.u) * Math.cos(about.yaw) +
      (feet.v - about.v) * Math.sin(about.yaw) >
      0.05);

/** Every place a number has either of them at, near enough. */
function treadIn(danced: Danced): Both<Mark[]> {
  const piece: Piece = REPERTOIRE[danced.name];
  const shown = Array.from({ length: LOOKS + 1 }, (_, nth) =>
    dancedAt(danced, (danced.counts * nth) / LOOKS),
  );
  return {
    body: shown.map(({ body }) => body),
    feet: shown.flatMap((pair) => (isAfoot(pair, piece) ? [pair.feet] : [])),
  };
}

/** The middle of a cell of so many each way, for a number to be danced about. */
const PLACES = 24;
const TURNS = 8;
/** Prime to all the places there are, so that going on by so many comes to each. */
const ONWARDS = 1511;

/** The places of any floor for a number made about `about`, each looked to every way, beginning with whichever a roll falls on. */
function* placesFrom(about: Mark, rolled: number): Generator<Frame> {
  const count = PLACES * PLACES * TURNS;
  const first = Math.floor(rolled * count);
  for (let nth = 0; nth < count; nth += 1) {
    const at = (first + nth * ONWARDS) % count;
    const cell = Math.floor(at / TURNS);
    const to = {
      u: ((cell % PLACES) + 0.5) / PLACES,
      v: (Math.floor(cell / PLACES) + 0.5) / PLACES,
      yaw: ((at % TURNS) * 2 * Math.PI) / TURNS,
    };
    yield { about, to, isMirrored: false };
  }
}

/** The places at what is `mounted`, so far `off` its wall, either way round. */
const placesAt = (
  about: Mark,
  mounted: readonly WallMounted[],
  off: number,
): Frame[] =>
  mounted.flatMap((one) => {
    const { at, facing } = one;
    const to = {
      u: at.u + facing.u * off,
      v: at.v + facing.v * off,
      yaw: facingYaw(one),
    };
    return [false, true].map((isMirrored) => ({ about, to, isMirrored }));
  });

/** Half as wide as a stall's door, in room sides. */
const HALF_A_DOOR = 0.065;

/** Everywhere in a room a number could be, the likeliest first. */
function places(
  setting: Setting,
  { at, about }: Piece,
  rolled: number,
): Iterable<Frame> {
  if (at === 'floor') return placesFrom(about, rolled);
  const fitted = fittedIn(setting);
  if (fitted === null) return [];
  const from = (frames: readonly Frame[]): Frame[] => {
    const first = Math.floor(rolled * frames.length);
    return [...frames.slice(first), ...frames.slice(0, first)];
  };
  if (at === 'basin') {
    const { basins } = fitted;
    return from(
      basins.flatMap((one) => placesAt(about, [one], one.lip.offWall)),
    );
  }
  // The nearer to shut the better, and any that is shut as good as another.
  const ajar = Object.groupBy(fitted.stalls, ({ angle }) => angle.toFixed(2));
  return Object.keys(ajar)
    .toSorted((a, b) => Number(a) - Number(b))
    .flatMap((angle) => {
      // One that stands ajar is knocked at where it stands.
      const swung = HALF_A_DOOR * Math.sin(Number(angle));
      return from(placesAt(about, ajar[angle] ?? [], -swung));
    });
}

/** How near the line of a wall anything of a number may be, open as that side of the room may be, in room sides. */
const FROM_LINE = 0.08;

const isInside = ({ u, v }: Mark): boolean =>
  Math.min(u, v, 1 - u, 1 - v) > FROM_LINE;

/** Where in a room `danced` is danced, once both come from where they are; null where there is no room for it. */
export function stagedIn(
  setting: Setting,
  danced: Danced,
  from: Both<InRoom>,
  rolled: number,
): Frame | null {
  const piece = REPERTOIRE[danced.name];
  const floors = groundsIn(setting);
  const tread = treadIn(danced);
  const getsTo = asBoth((which) =>
    reaching(floors[which], from[which], SIZES[which]),
  );
  for (const ease of [0, 1] as const) {
    const isClear = (frame: Frame, which: 'body' | 'feet'): boolean => {
      const floor: Floor = floors[which];
      const room = SIZES[which].dances[ease];
      const [starts] = tread[which];
      return (
        tread[which].every((made) => {
          const at = markIn(frame, made);
          return isInside(at) && floor.clearAt(at) >= room;
        }) &&
        (starts === undefined || getsTo[which](markIn(frame, starts)))
      );
    };
    for (const frame of places(setting, piece, rolled)) {
      if (isClear(frame, 'body') && isClear(frame, 'feet')) return frame;
    }
  }
  return null;
}
