import assert from 'node:assert/strict';

import type { Location } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import { endOf, type Life, sampled } from '../../course';
import {
  NOW,
  revenantAt,
  type Stage,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

export const HOUR = 3_600_000;

/** Rooms of the shower floor somebody stands in. */
export const PLACES: Room[] = [1n, 2n, 5n, 8n, 13n, 20n].map((at) => ({
  n: 13,
  x: 500n + at * 37n,
  y: 900n + at * 53n,
}));

/** `many` that hunt `quarry` from rooms about theirs, each one's player `byOf` its number. */
export const packAbout = (
  { n, x, y }: Room,
  quarry: Location,
  many: number,
  byOf: (index: number) => string,
) =>
  Array.from({ length: many }, (_, index) => {
    const [east, south] = [
      ((index * 7 + 2) % 9) - 4,
      ((index * 5 + 7) % 9) - 4,
    ];
    const from = { n, x: x + BigInt(east), y: y + BigInt(south) };
    return {
      ...revenantAt(standsIn(from), quarry, `being ${index}`),
      by: byOf(index),
    };
  });

export const livesOf = ({ rows }: Stage): Life[] => [...rows.values()];

export const placesAt = (stage: Stage, now: number): Location[] =>
  livesOf(stage).map(({ plan }) => sampled(plan.course, now));

/** Whether all stand, to go on at the first step of their quarry. */
export const areStanding = (stage: Stage): boolean =>
  livesOf(stage).every(
    ({ plan: { course } }) => endOf(course) - course.starts > HOUR,
  );

/** `many` come to a stand about whoever stands in `room`, and when: all theirs, but for what `byOf` says. */
export function gathered(
  room: Room,
  many: number,
  { isOwn = false, byOf = (_: number): string => 'who' } = {},
) {
  const quarry = standsIn(room, 0.55, 0.45);
  const stage = staged(packAbout(room, quarry, many, byOf));
  if (isOwn) stage.owned.add(quarry.room);
  const { now } = ticked(stage, NOW, NOW + HOUR, () => areStanding(stage));
  assert.ok(areStanding(stage), `${many} never came to rest by ${quarry.room}`);
  return { stage, quarry, now };
}
