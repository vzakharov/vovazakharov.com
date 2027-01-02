/** Trains to ride: those of a few lines laid for tests, over an hour. */
import assert from 'node:assert/strict';

import { diceOf } from '../../floor';
import { type Crossroads, type TrainAt, trainsAt } from '../../line';
import { FLOOR, LAID, TRACKS } from '../../line/index.test-only';
import { METRO_FLOOR } from '../../metro';
import type { GroundPose } from '../../room';
import { fromCarriage, type Service, servicing, sidingDice } from '../../train';
import type { Coach } from './coach';

const { bent } = diceOf({ seed: '7', maze: 0 });
export const sideOf = sidingDice({ bent });
const LINES = {
  towns: FLOOR,
  laid: TRACKS,
  bent,
  nameAt: (at: Crossroads) => at.join('/'),
};
const BEGUN = 1_800_000_000_000;

function serviceOf(number: number): Service {
  const laid = servicing(LINES, number);
  for (;;) {
    const { done, value } = laid.next();
    if (done !== true) continue;
    assert.ok(value !== null);
    return value;
  }
}
const SERVICES = LAID.map(([{ number }]) => serviceOf(number));

/** Every line's first train now and then, over an hour, those alone that `isOne` takes. */
export function* seen(
  isOne: (train: TrainAt) => boolean,
): Generator<readonly [Service, TrainAt, number]> {
  for (const service of SERVICES) {
    for (let second = 0; second < 3600; second += 7) {
      const epochMs = BEGUN + second * 1000;
      const [train] = trainsAt(service, sideOf, epochMs);
      if (isOne(train)) yield [service, train, epochMs];
    }
  }
}

export const isStood = ({ stand }: TrainAt): boolean =>
  stand !== null && stand.stood > 5 && stand.left > 8;
export const isGoing = ({ speed }: TrainAt): boolean => speed > 2;

export function firstOf<T>(all: Iterable<T>): T {
  const first = all[Symbol.iterator]().next();
  if (first.done === true) throw new Error('None of them');
  return first.value;
}

/** Where somebody at a spot of a carriage's own frame is. */
export const poseAt = (
  coach: Coach,
  spot: readonly [number, number],
): GroundPose => {
  const [x, y] = fromCarriage(coach, spot);
  return {
    n: METRO_FLOOR,
    x: BigInt(Math.floor(x)),
    y: BigInt(Math.floor(y)),
    u: x - Math.floor(x),
    v: y - Math.floor(y),
    yaw: 1,
  };
};
