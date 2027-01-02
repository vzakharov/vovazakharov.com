import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { METRE } from '@/cube/shared/lib/room-shape';

import { mazeBuilt } from '../../footing';
import { crossingAt, type Spot, type TrainAt } from '../../line';
import { maze } from '../../maze';
import { serviceBy } from '../../maze/index.test-only';
import { METRO_FLOOR } from '../../metro';
import type { Quad } from '../../room';
import { railsAt } from '../../train';
import { planted } from '../../wall';
import { tracks } from './track';

const rolled = maze(planted);
const walls = mazeBuilt(rolled);

const STILL = { speed: 0, stand: null } as const;

const isRail = ({ surface, normal }: Quad): boolean =>
  surface === 'metal' && normal[1] === 1;

/** The tops of the rails about a place, each as its corners are on the floor. */
function railsAbout([x, y]: Spot): readonly Spot[][] {
  const around = Array.from({ length: 21 }, (_, nth) => nth - 10);
  return around.flatMap((east) =>
    around.flatMap((south) => {
      const [u, v] = [Math.floor(x) + east, Math.floor(y) + south];
      const room = { n: METRO_FLOOR, x: BigInt(u), y: BigInt(v) };
      return walls
        .footingOf(room)
        .laid.flatMap((span) => tracks(span, room, false))
        .filter((quad) => isRail(quad))
        .map(({ corners }) => corners.map(([a, , b]): Spot => [u + a, v + b]));
    }),
  );
}

/** Whether a place is over what has those corners, in turn. */
const isOver = (corners: readonly Spot[], [x, y]: Spot): boolean => {
  const turns = corners.map((a, nth) => {
    const b = corners[(nth + 1) % corners.length] ?? a;
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  });
  return turns.every((one) => one <= 0) || turns.every((one) => one >= 0);
};

describe('the points at a line’s end', () => {
  it('have a rail under either wheel of a train, whichever track it has there and goes on by', () => {
    const service = serviceBy(rolled);
    const { line } = service;
    for (const [stand, on] of [
      [line.stands[0] ?? 0, 1],
      [line.stands.at(-1) ?? 0, -1],
    ] as const) {
      const rails = railsAbout(crossingAt(line, stand + on * 11.5).at);
      for (const heading of [1, -1] as const)
        for (const side of [1, -1] as const) {
          const sides = [side, side] as const;
          const train: TrainAt = { ...STILL, along: stand, heading, sides };
          for (let away = 6; away < 17; away += 0.3) {
            const along = stand + on * away;
            const [x, y] = railsAt(service, train, along);
            const { way } = crossingAt(line, along);
            for (const off of [-0.75 * METRE, 0.75 * METRE]) {
              const wheel: Spot = [x - way[1] * off, y + way[0] * off];
              assert.ok(
                rails.some((rail) => isOver(rail, wheel)),
                `${away} from a stand, on ${side} for ${heading}`,
              );
            }
          }
        }
    }
  });
});
