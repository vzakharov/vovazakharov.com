import {
  type Corner,
  type DoorWall,
  type Half,
  halfAt,
  type Slants,
  stepped,
  STEPS,
  STRAIGHT,
  turnedCorner,
  wallAcross,
} from '@/cube/entities/world';

import { centredOn, type Known, placeOf, sideKey } from '../../chart';
import { aslantBy } from './aslant';
import type { Box } from './lit-shape';
import { shownIn, type Stands } from './shown';

export const SIZE = { width: 400, height: 400 };
/** Halfway across the deepest floor. */
const MIDDLE = 1n << 64n;
/** The pixels a room's side takes. */
export const SIDE = 20;

/** A room, off the middle one. */
type Offset = readonly [east: number, south: number];
/** The east or south side of a room. */
export type Side = readonly [...Offset, 'east' | 'south'];

const cell = ([east, south]: Offset) => ({
  x: MIDDLE + BigInt(east),
  y: MIDDLE + BigInt(south),
});
const sideAt = ([east, south, side]: Side) => ({
  n: 66,
  ...cell([east, south]),
  isEast: side === 'east',
});
const keys = (sides: readonly Side[]): string[] =>
  sides.map((side) => sideKey(sideAt(side)));

/** What a map holds: rooms only seen, and those stood in; and sides looked at, those of doors opened or gone through among them. */
export type Mapped = {
  seen?: readonly Offset[];
  walked?: readonly Offset[];
  sides?: readonly Side[];
  opened?: readonly Side[];
  crossed?: readonly Side[];
};

/** What a maze has at its sides, but for those with nothing there; null for one not laid. */
export type Standing = ReadonlyArray<readonly [Side, Stands | null]>;

/** A maze that shuts the rooms of `mapped` in: a wall at each side looked at that has a room of the map on one hand alone. */
export function shutIn({
  seen = [],
  walked = [],
  sides = [],
}: Mapped): Standing {
  const rooms = new Set([...seen, ...walked].map((at) => at.join('/')));
  return sides
    .filter(([east, south, side]) => {
      const past = side === 'east' ? [east + 1, south] : [east, south + 1];
      return [[east, south], past].some((at) => !rooms.has(at.join('/')));
    })
    .map((side) => [side, 'wall']);
}

/** A map of the deepest floor, everything on it so far from its middle. */
export const map = ({
  seen = [],
  walked = [],
  sides = [],
  opened = [],
  crossed = [],
}: Mapped): Known => ({
  rooms: new Map(
    [...seen, ...walked].map((at) => [placeOf(cell(at)), cell(at)]),
  ),
  sides: new Map(
    [...sides, ...opened, ...crossed].map((side) => [
      sideKey(sideAt(side)),
      sideAt(side),
    ]),
  ),
  opened: new Set(keys(opened)),
  crossed: new Set(keys(crossed)),
  walked: new Set(walked.map((at) => placeOf(cell(at)))),
});

/** The middle room's square at the canvas's middle. */
const VIEW = centredOn({ n: 66, ...cell([0, 0]) }, { u: 0.5, v: 0.5 }, SIDE);

/** A slanted wall across a corner of the room `at`: whether nobody has the floor behind it, or the room through its side with the corner's number. */
type Cutting = { at: Offset; corner: Corner; isSealed: boolean };

const halfKey = (wall: DoorWall, half: Half): string =>
  `${sideKey(wall)} ${String(half)}`;

/** The slants of a maze that has those of `cuttings` alone, and none of the walls that ended behind one opened. */
export const slanting = (...cuttings: readonly Cutting[]): Slants => {
  const gone = new Set(
    cuttings
      .filter(({ isSealed }) => !isSealed)
      .flatMap(({ at, corner }) =>
        [corner, turnedCorner(corner, 1)].map((side) =>
          halfKey(
            wallAcross({ n: 66, ...cell(at) }, STEPS[side]),
            halfAt(side, corner),
          ),
        ),
      ),
  );
  return {
    cutsOf: (room) =>
      cuttings
        .filter(({ at }) => placeOf(cell(at)) === placeOf(room))
        .map(({ corner, isSealed }) => ({
          corner,
          beyond: isSealed ? null : stepped(room, STEPS[corner]),
        })),
    stands: (wall, half) => !gone.has(halfKey(wall, half)),
    isBare: () => false,
  };
};

/** What a canvas of `size` shows of `known`, in a maze that has `standing` at its sides and nothing at any other, and walls slanting as `slants` has them. */
export function shownOf(
  known: Known,
  standing: Standing = [],
  size = SIZE,
  slants = STRAIGHT,
) {
  const at = new Map(
    standing.map(([side, stands]) => [sideKey(sideAt(side)), stands]),
  );
  return shownIn(known, VIEW, size, {
    standsAt: (side) => {
      const stands = at.get(sideKey(side));
      return stands === null ? undefined : (stands ?? 'nothing');
    },
    halvesAt: (wall) => [slants.stands(wall, 0), slants.stands(wall, 1)],
    aslantAt: ({ x, y }) => aslantBy(slants, { n: 66, x, y }),
  });
}

/** `shownOf` for a map that holds `mapped`. */
export const shown = (
  mapped: Mapped,
  standing?: Standing,
  size?: typeof SIZE,
  slants?: Slants,
) => shownOf(map(mapped), standing, size, slants);

/** The right edge of a box on the canvas. */
export const right = ({ left, width }: Box): number => left + width;
