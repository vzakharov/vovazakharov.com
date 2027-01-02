import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import { METRE } from '@/cube/shared/lib/room-shape';
import {
  COACH,
  type Coach,
  crossingAt,
  fromCarriage,
  inCarriage,
  maze,
  METRO_FLOOR,
  planted,
  type Pose,
  type Room,
  type Spot,
  squareHolding,
  type TrainAt,
  trainsAt,
} from '@/cube/entities/world';
import { serviceBy } from '@/cube/entities/world/index.test-only';
import {
  type Input,
  play,
  type Player,
  standingAt,
  STILL,
} from '@/cube/features/player';

import { coachesNear } from '../../running';
import { walkAboard } from './walk-aboard';

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });

const rolled = maze(planted);
const service = serviceBy(rolled);

const roomAt = (x: number, y: number): Room => ({
  n: METRO_FLOOR,
  x: BigInt(Math.floor(x)),
  y: BigInt(Math.floor(y)),
});

// The page knows of this line alone, wherever by it somebody is.
const { alongs, number } = service.line;
for (let along = alongs[0] ?? 0; along < (alongs.at(-1) ?? 0); along += 4) {
  const [x, y] = crossingAt(service.line, along).at;
  for (const [east, south] of [
    [0, 0],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ] as const)
    rolled.tellServices(squareHolding(roomAt(x + east, y + south)), {
      numbers: [number],
      services: [service],
    });
}

const trainAt = (epochMs: number): TrainAt =>
  trainsAt(service, rolled.sideOf, epochMs)[0];

/** The first instant from `epochMs` on that the train `isSo` at. */
function until(epochMs: number, isSo: (train: TrainAt) => boolean): number {
  for (let ms = 0; ms < 3_600_000; ms += 100)
    if (isSo(trainAt(epochMs + ms))) return epochMs + ms;
  throw new Error('Never, in an hour');
}

/** When its doors are wide open, and when they begin to shut and have shut since. */
const OPEN = until(
  1_800_000_000_000,
  ({ stand }) => stand !== null && stand.stood > 3 && stand.left > 9,
);
const SHUTTING = until(OPEN, ({ stand }) => (stand?.left ?? 0) < 4.2);
const SHUT = until(OPEN, ({ stand }) => stand === null);

const poseAt = ([x, y]: Spot, yaw: number): Pose => ({
  ...roomAt(x, y),
  u: x - Math.floor(x),
  v: y - Math.floor(y),
  yaw,
  elevation: 0,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
});

/** Its first carriage at an instant, and the side its doors open on: 1 to the right. */
function carriageAt(epochMs: number): { coach: Coach; side: 1 | -1 } {
  const { along } = trainAt(epochMs);
  const [x, y] = crossingAt(service.line, along).at;
  const by = poseAt([x, y], 0);
  const coach = coachesNear(by, epochMs, null).find(
    ({ of }) => of.train === 0 && of.carriage === 0,
  );
  assert.ok(coach !== undefined);
  return { coach, side: coach.ajar[1] > 0 ? 1 : -1 };
}

/** Somebody at the doorway ahead, `out` of the carriage's middle the way its doors open, who faces it or `isLeaving`. */
function byDoorway(epochMs: number, out: number, isLeaving = false): Player {
  const { coach, side } = carriageAt(epochMs);
  const [x, y] = fromCarriage(coach, [COACH.doorway, side * out]);
  const across = Math.atan2(coach.way[1], coach.way[0]) + (side * Math.PI) / 2;
  return standingAt(poseAt([x, y], isLeaving ? across : across + Math.PI));
}

const FRAME_MS = 40;
const WALKING: Input = { ...STILL, walk: 1 };

/** A walk of somebody's from an instant on, over level ground with nothing on it but trains. */
function walking(begun: Player, from: number) {
  let now = from;
  let player = begun;
  const train = walkAboard(null, () => now);
  return {
    train,
    player: () => player,
    /** Goes on as `input` says till an instant, `seen` being told of every frame. */
    till: (end: number, input: Input = STILL, seen?: () => void) => {
      while (now < end) {
        now += FRAME_MS;
        player = { ...player, pose: train.gone(player.pose) };
        const ways = train.among(
          { isOpenEast: () => true, isOpenSouth: () => true },
          player.pose,
        );
        player = train.after(
          play(player, input, FRAME_MS / 1000, ways, null),
          FRAME_MS / 1000,
        );
        seen?.();
      }
    },
  };
}

const OUTSIDE = COACH.half + 0.6 * METRE;

describe('somebody who walks by a train', () => {
  it('gets on at its doors, rides to the next stop and gets off there', () => {
    const walk = walking(byDoorway(OPEN, OUTSIDE), OPEN);
    assert.equal(walk.train.seat(), null);
    assert.equal(walk.train.stride(), null);
    walk.till(OPEN + 3000, WALKING);
    const seat = walk.train.seat();
    assert.ok(seat !== null);
    const { line, train, carriage, ahead, right } = seat;
    assert.deepEqual([line, train, carriage], [number, 0, 0]);
    assert.ok(walk.train.stride() !== null);

    const stood = until(
      SHUT,
      ({ stand }) => stand !== null && stand.stood > 3 && stand.left > 9,
    );
    walk.till(stood, STILL, () => {
      const now = walk.train.seat();
      assert.ok(now !== null);
      const moved = Math.hypot(now.ahead - ahead, now.right - right);
      assert.ok(moved < 1e-3);
    });

    const leaving = walking(byDoorway(stood, 0, true), stood);
    leaving.till(stood + 200);
    assert.ok(leaving.train.seat() !== null);
    leaving.till(stood + 4000, WALKING);
    assert.equal(leaving.train.seat(), null);
  });

  it('stays in with its doors shut, whichever way they run', () => {
    const walk = walking(byDoorway(OPEN, 0, true), OPEN);
    walk.till(OPEN + 200);
    walk.till(SHUTTING + 1700, { ...STILL, turnKeys: 1 });
    const running: Input = { ...WALKING, running: true, turnKeys: 0.3 };
    walk.till(SHUT + 20_000, running, () => {
      const seat = walk.train.seat();
      assert.ok(seat !== null);
      assert.ok(COACH.half - Math.abs(seat.right) > 0.9 * BODY_RADIUS);
      assert.ok(COACH.long / 2 - Math.abs(seat.ahead) > 0.9 * BODY_RADIUS);
    });
  });

  it('is clearly in or clearly out once its doors have shut on them', () => {
    const [ins, outs] = [[], []] as [number[], number[]];
    for (let out = -3; out <= 3; out += 0.5) {
      const at = COACH.half + out * 0.5 * BODY_RADIUS;
      const walk = walking(byDoorway(SHUTTING, at), SHUTTING);
      walk.till(SHUT + 4000);
      const seat = walk.train.seat();
      if (seat === null) {
        outs.push(out);
        const { coach } = carriageAt(SHUTTING);
        const { x, y, u, v } = walk.player().pose;
        const [, right] = inCarriage(coach, [Number(x) + u, Number(y) + v]);
        const off = Math.abs(right) - COACH.half;
        assert.ok(off > 0.9 * BODY_RADIUS, `${String(out)}: out by ${off}`);
      } else {
        ins.push(out);
        const off = COACH.half - Math.abs(seat.right);
        assert.ok(off > 0.9 * BODY_RADIUS, `${String(out)}: in by ${off}`);
      }
    }
    assert.ok(ins.length > 2 && outs.length > 2);
  });
});
