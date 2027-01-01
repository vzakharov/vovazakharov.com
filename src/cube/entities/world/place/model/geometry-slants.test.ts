import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LEVEL_FLOOR } from '../../footing';
import { maze } from '../../maze';
import { cellsFrom, type Pose, type Quad, type Room } from '../../room';
import { isPast, mazeDoored, planted } from '../../wall';
import {
  drawsFrom,
  meets,
  type Point,
  standing,
} from '../../wall/index.test-only';
import { faces } from './geometry';

const rolled = maze(planted);
const { slants, ...straight } = mazeDoored(rolled);
const walls = { ...straight, slants };

const PILLAR = 0.03;
const REACH = 3;

const eyes = cellsFrom({ x: 40_000n, y: 1234n }, 40)
  .map((cell): Room => ({ n: 20, ...cell }))
  .filter((room) => slants.cutsOf(room).length > 0);

/** Every face of the floor within `REACH` rooms of `eye`. */
function drawnRound(eye: Room): Quad[] {
  const { n, x, y } = eye;
  const first = { x: x - BigInt(REACH), y: y - BigInt(REACH) };
  const near = cellsFrom(first, 2 * REACH + 1).map((cell) => ({ n, ...cell }));
  const pose: Pose = {
    ...eye,
    u: 0.5,
    v: 0.5,
    eyeAbove: 0.32,
    scale: 1,
    yaw: 0,
    elevation: 0,
  };
  const view = {
    near,
    above: [],
    below: [],
    overhead: null,
    topmost: { n: n - 1, x: x / 2n, y: y / 2n },
  };
  return faces(
    rolled,
    slants,
    pose,
    view,
    () => null,
    null,
    () => false,
    () => ({ halfWide: PILLAR, quarterFaces: 0, flares: 0 }),
    null,
    () => LEVEL_FLOOR,
  );
}

const isUpright = ({ normal }: Quad): boolean => Math.abs(normal[1]) < 1e-9;

/** What an upright face stands on. */
const footOf = ({ corners }: Quad): readonly [Point, Point] => {
  const points = corners.map(([east, , south]): Point => [east, south]);
  const [first] = points;
  const other = points.find(
    ([east, south]) =>
      first !== undefined &&
      Math.hypot(east - first[0], south - first[1]) > 1e-9,
  );
  assert.ok(first && other);
  return [first, other];
};

/** How far `[east, south]` is from the stretch from `a` to `b`. */
const offFrom = ([east, south]: Point, [a, b]: readonly [Point, Point]) => {
  const [de, ds] = [b[0] - a[0], b[1] - a[1]];
  const share =
    ((east - a[0]) * de + (south - a[1]) * ds) / (de * de + ds * ds);
  const on = Math.min(1, Math.max(0, share));
  return Math.hypot(a[0] + de * on - east, a[1] + ds * on - south);
};

describe('slanted walls', () => {
  it('are closed all round, seen from anywhere among them', () => {
    const random = drawsFrom(3);
    let met = 0;
    for (const eye of eyes) {
      const stretches = standing(walls, eye, REACH);
      const drawn = drawnRound(eye)
        .filter((quad) => isUpright(quad))
        .map((quad) => ({ quad, foot: footOf(quad) }));
      for (let ray = 0; ray < 200; ray += 1) {
        const from: Point = [random(), random()];
        const [u, v] = from;
        const isWalledIn = slants
          .cutsOf(eye)
          .some(
            ({ corner, beyond }) => beyond === null && isPast({ u, v }, corner),
          );
        if (
          isWalledIn ||
          stretches.some((stretch) => offFrom(from, stretch) < 2 * PILLAR)
        )
          continue;
        const angle = 2 * Math.PI * random();
        const along: Point = [Math.cos(angle), Math.sin(angle)];
        const wall = Math.min(
          ...stretches.map((stretch) => meets(from, along, stretch)),
        );
        if (wall > REACH - 1) continue;
        const [first] = drawn
          .map(({ quad, foot }) => ({ quad, far: meets(from, along, foot) }))
          .toSorted((a, b) => a.far - b.far);
        assert.ok(first);
        const { quad, far } = first;
        met += 1;
        const about = `${JSON.stringify([from, along])} from ${eye.x}/${eye.y}`;
        assert.ok(far <= wall, `passes a wall ${about}`);
        const [east, , south] = quad.normal;
        assert.ok(
          east * along[0] + south * along[1] < 0,
          `meets the back of a ${quad.surface} ${about}`,
        );
      }
    }
    assert.ok(met > 1000);
  });

  it('leave no floor bare but behind them', () => {
    for (const eye of eyes) {
      const sealed = slants
        .cutsOf(eye)
        .filter(({ beyond }) => beyond === null).length;
      let covered = 0;
      for (const { surface, corners } of drawnRound(eye)) {
        const isInSquare = corners.every(
          ([east, up, south]) =>
            up === 0 &&
            Math.abs(east - 0.5) <= 0.5 &&
            Math.abs(south - 0.5) <= 0.5,
        );
        if (surface !== 'floor' || !isInSquare) continue;
        const [a, b, c, d] = corners;
        const twice =
          (c[0] - a[0]) * (d[2] - b[2]) - (d[0] - b[0]) * (c[2] - a[2]);
        covered += Math.abs(twice) / 2;
      }
      assert.ok(Math.abs(covered - (1 - sealed / 8)) < 1e-9);
    }
  });
});
