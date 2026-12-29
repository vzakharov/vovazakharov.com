import { pick } from '@/kernel/shared/lib/collections';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  boughtFirst,
  type Cell,
  type DoorWall,
  isPortal,
  type Room,
  shutOf,
  type Slants,
  SLANTS_TOLD_BY,
  STRAIGHT,
  type TurnOf,
} from '@/cube/entities/world';

import { floorPlan, type Laying } from '../../chart';
import { type AslantAt, aslantBy, UNSLANTED } from './aslant';
import type { Bought } from './bought';
import { BOTH_HALVES, type Maze, type Stands } from './shown';

/** Where the planted walls slant about `room`; undefined until as many are laid as it takes to tell. */
function slantsAbout(
  { n, x, y }: Room,
  isLaid: Laying['isLaid'],
): Slants | undefined {
  const { slants } = floorPlan;
  if (slants === STRAIGHT) return slants;
  const last = roomsAcross(n) - 1n;
  const onFloor = (at: bigint): bigint =>
    at < 0n ? 0n : at > last ? last : at;
  const ways = [-SLANTS_TOLD_BY, SLANTS_TOLD_BY].map(BigInt);
  // All four are asked, for asking has the walls there laid.
  const laid = ways.flatMap((east) =>
    ways.map((south) =>
      isLaid({ n, x: onFloor(x + east), y: onFloor(y + south) }),
    ),
  );
  return laid.includes(false) ? undefined : slants;
}

/** `of`'s answer about each thing the map holds, worked out once while it does, a map being drawn every frame; undefined ones are asked for again. */
function onceKnown<Of extends object, Answer, Asked extends unknown[]>(
  of: (one: Of, ...asked: Asked) => Answer | undefined,
): typeof of {
  const kept = new WeakMap<Of, Answer>();
  return (one, ...asked) => {
    const known = kept.get(one) ?? of(one, ...asked);
    if (known !== undefined) kept.set(one, known);
    return known;
  };
}

type IsLaid = Laying['isLaid'];

const plantedAt = onceKnown((wall: DoorWall, isLaid: IsLaid) => {
  if (!isLaid(wall)) return;
  const shut: Stands = shutOf(floorPlan, wall) ?? 'nothing';
  return shut === 'door' && isPortal(wall) ? 'portal' : shut;
});

const halvesAt = onceKnown((wall: DoorWall, isLaid: IsLaid) => {
  const slants = slantsAbout(wall, isLaid);
  if (slants === undefined) return;
  return [slants.stands(wall, 0), slants.stands(wall, 1)] as const;
});

const aslantOn = onceKnown((room: Cell, isLaid: IsLaid, n: number) => {
  const here = { n, ...pick(room, 'x', 'y') };
  const slants = slantsAbout(here, isLaid);
  return slants === undefined ? slants : aslantBy(slants, here);
});

/** Every `Bought` is made anew once any room is sold, so what is kept of one is never of older turns. */
const boughtAslantOn = onceKnown(
  ({ x, y }: Bought, isLaid: IsLaid, n: number, turnOf: TurnOf) => {
    const slants = slantsAbout({ n, x, y }, isLaid);
    return slants && aslantBy(boughtFirst(slants, turnOf), { n, x, y });
  },
);

/** A maze to draw, and the rooms bought in it. */
export type MazeToDraw = Maze & {
  /** What slanted walls make of a room somebody bought, a shared corner being its own where it was bought first. */
  boughtAslantAt: AslantAt<Bought>;
  /** Whether all asked of it so far was laid. */
  isTold: () => boolean;
};

/** The planted maze on floor `n`, whose rooms were bought in the turns of `turnOf`. */
export function mazeToDraw(
  n: number,
  isLaid: IsLaid,
  turnOf: TurnOf,
): MazeToDraw {
  let isTold = true;
  const told = <Answer>(answer: Answer | undefined): Answer | undefined => {
    if (answer === undefined) isTold = false;
    return answer;
  };
  return {
    standsAt: (wall) => told(plantedAt(wall, isLaid)),
    halvesAt: (wall) => told(halvesAt(wall, isLaid)) ?? BOTH_HALVES,
    aslantAt: (room) => told(aslantOn(room, isLaid, n)) ?? UNSLANTED,
    boughtAslantAt: (room) =>
      told(boughtAslantOn(room, isLaid, n, turnOf)) ?? UNSLANTED,
    isTold: () => isTold,
  };
}
