import { pick } from '@/kernel/shared/lib/collections';

import type { Sold } from '@/cube/shared/backend-protocol';
import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  type Cell,
  type DoorWall,
  isPortal,
  type Room,
  shutOf,
  SLANTS_TOLD_BY,
  STRAIGHT,
} from '@/cube/entities/world';

import { floorPlan, floorPlanAmong, type Laying } from '../../chart';
import { aslantBy, UNSLANTED } from './aslant';
import { BOTH_HALVES, type Maze, type Stands } from './shown';

type IsLaid = Laying['isLaid'];

/** Whether as many of the planted walls about `room` are laid as it takes to tell where they slant. */
function isLaidAbout({ n, x, y }: Room, isLaid: IsLaid): boolean {
  if (floorPlan.slants === STRAIGHT) return true;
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
  return !laid.includes(false);
}

/** `of`'s answer about each thing the map holds, worked out once while it does, a map being drawn every frame; undefined ones are asked for again. */
function onceKnown<Of extends object, Answer, Asked extends unknown[]>(
  of: (one: Of, ...asked: Asked) => Answer,
): typeof of {
  const kept = new WeakMap<Of, Answer>();
  return (one, ...asked) => {
    const known = kept.get(one) ?? of(one, ...asked);
    if (known !== undefined) kept.set(one, known);
    return known;
  };
}

const plantedAt = onceKnown((wall: DoorWall, isLaid: IsLaid) => {
  if (!isLaid(wall)) return;
  const shut: Stands = shutOf(floorPlan, wall) ?? 'nothing';
  return shut === 'door' && isPortal(wall) ? 'portal' : shut;
});

const halvesAt = onceKnown((wall: DoorWall, isLaid: IsLaid) => {
  if (!isLaidAbout(wall, isLaid)) return;
  const { slants } = floorPlan;
  return [slants.stands(wall, 0), slants.stands(wall, 1)] as const;
});

/** What slanted walls make of a room, kept apart for each `sold`: it is another once any room is bought, and a corner may then have changed hands. */
const aslantAmong = onceKnown((sold: Sold) => {
  const { slants } = floorPlanAmong({ sold });
  return onceKnown((room: Cell, isLaid: IsLaid, n: number) => {
    const here = { n, ...pick(room, 'x', 'y') };
    return isLaidAbout(here, isLaid) ? aslantBy(slants, here) : undefined;
  });
});

/** A maze to draw. */
type MazeToDraw = Maze & {
  /** Whether all asked of it so far was laid. */
  isTold: () => boolean;
};

/** The planted maze on floor `n`, a corner open to two rooms being the floor of the one bought first of those `sold`. */
export function mazeToDraw(n: number, isLaid: IsLaid, sold: Sold): MazeToDraw {
  const aslantOn = aslantAmong(sold);
  let isTold = true;
  const told = <Answer>(answer: Answer | undefined): Answer | undefined => {
    if (answer === undefined) isTold = false;
    return answer;
  };
  return {
    standsAt: (wall) => told(plantedAt(wall, isLaid)),
    halvesAt: (wall) => told(halvesAt(wall, isLaid)) ?? BOTH_HALVES,
    aslantAt: (room) => told(aslantOn(room, isLaid, n)) ?? UNSLANTED,
    isTold: () => isTold,
  };
}
