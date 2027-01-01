import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { InRoom, Setting } from '@/cube/entities/world';
import {
  cellMiddle,
  CELLS,
  fittedIn,
  type Floor,
  freePlace,
  groundIn,
  pinSpotIn,
} from '@/cube/features/decor';

import {
  type End,
  facingYaw,
  movedBy,
  type Spot,
  spotBy,
  type Standing,
} from '../../../roam';
import type { Deed, Doing } from './doings';

const { PI } = Math;

/** How much room it takes and how high it reaches, in room sides. */
export const FISH_SIZE = { elbows: 0.075, tall: 0.2 };

/** How much room it wants on every side for a thing. */
const ROOMY: Record<Doing, number> = {
  sip: 0.1,
  dip: 0.12,
  spill: 0.13,
  flop: 0.14,
  flood: 0.13,
};

/** Where its tail, its nose and what is before its nose are from under its hips as it stands there, in room sides ahead. */
const REACHES = [-0.14, -0.1, -0.06, 0.06, 0.1, 0.13] as const;

/** As much room as it needs about any of those. */
const AT_EASE = 0.025;

/** How much nearer than a wall an open side of a room is to it, in room sides: its water stands there upright, and nothing of it is to stick out of that. */
const SHY = 0.08;

/** How far inside the sides of its room a place is, past as near as it likes to be. */
const withinSides = ({ u, v }: InRoom): number =>
  Math.min(u, 1 - u, v, 1 - v) - SHY;

/** The floor of a room for what it does in there and does not pass through: an open side is as good as a wall. */
export function insideOf(setting: Setting): Floor {
  const { clear, clearAt } = groundIn(setting, FISH_SIZE);
  return {
    clear: clear.map((away, cell) => {
      const u = cellMiddle(cell % CELLS);
      const v = cellMiddle(Math.floor(cell / CELLS));
      return Math.min(away, withinSides({ u, v }));
    }),
    clearAt: (at) => Math.min(clearAt(at), withinSides(at)),
  };
}

/** Where it finds a place for each of what it does on a night. */
const placed = rollWith(
  roll.over(
    roll.key({ night: roll.int, inOrder: roll.int }),
    roll.struct({
      where: roll.uniform(0, 1),
      yaw: roll.uniform(-PI, PI),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/fish-in-shoes/place/${path}`),
);

/** The way to look at `at` that has the most room ahead and behind, the first of them from `yaw` round where there is enough. */
function lengthways(floor: Floor, at: InRoom, yaw: number): Standing {
  let [best, most] = [yaw, -Infinity];
  for (let nth = 0; nth < 16; nth += 1) {
    const way = yaw + (nth * PI) / 8;
    const room = Math.min(
      ...REACHES.map((off) => floor.clearAt(movedBy(at, off, way))),
    );
    if (room <= most + 1e-3) continue;
    [best, most] = [way, room];
    if (most >= AT_EASE) break;
  }
  return { ...at, yaw: Math.atan2(Math.sin(best), Math.cos(best)) };
}

/** Where on `night` it does `deed` in a room, coming from `from`. */
export function placeFor(
  setting: Setting,
  { does, inOrder }: Deed,
  night: number,
  from: End,
): Spot {
  const floor = insideOf(setting);
  const { where, yaw } = placed.at({ night, inOrder });
  const start = 'inside' in from ? from.inside : from.via;
  const roomy = ROOMY[does];
  const at = freePlace(
    floor,
    start,
    { ...pick(FISH_SIZE, 'elbows'), roomy },
    where,
  );
  return { at: lengthways(floor, at, yaw), via: at };
}

/** How far outside its stall it stands as its night in the room begins and ends, in room sides. */
const OUTSIDE = 0.1;

/** Just outside its stall, its back to that as it comes out and its face as it goes in; null in a room with no sheet of its own. */
export function beforeStall(setting: Setting, isOut: boolean): Spot | null {
  const [pinned, fitted] = [pinSpotIn(setting), fittedIn(setting)];
  if (pinned === null || fitted === null) return null;
  const { at } = spotBy(pinned, {
    standsOff: fitted.stallsDeep + OUTSIDE,
    sidles: 0,
    veers: 0,
  });
  const yaw = facingYaw(pinned) + (isOut ? 0 : PI);
  return { at: { ...at, yaw }, via: at };
}
