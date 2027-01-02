import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { diceOf } from '../../floor';
import {
  crossingAt,
  type Crossroads,
  lengthBetween,
  LONGEST_TRAIN,
  TRACK,
  type TrainAt,
  trainsAt,
} from '../../line';
import { FLOOR, LAID, TRACKS } from '../../line/index.test-only';
import {
  carriagesAt,
  COACH,
  fromCarriage,
  fromMiddle,
  inCarriage,
} from './carriage';
import { kindBy, TRAIN_KINDS, TRAINS } from './kinds';
import { type Service, servicing, sidingDice } from './service';
import { strikeBy } from './struck';

const { bent } = diceOf({ seed: '7', maze: 0 });
const LINES = {
  towns: FLOOR,
  laid: TRACKS,
  bent,
  nameAt: (at: Crossroads) => at.join('/'),
};
const sideOf = sidingDice({ bent });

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
const BEGUN = 1_800_000_000_000;

/** Every line's trains now and then, over an hour. */
function* seen(): Generator<readonly [Service, TrainAt]> {
  for (const service of SERVICES) {
    for (let second = 0; second < 3600; second += 41) {
      for (const train of trainsAt(service, sideOf, BEGUN + second * 1000))
        yield [service, train];
    }
  }
}

/** A moment a service's first train is at full tilt, and where it is half a minute's tenth later. */
function* rushing(): Generator<readonly [Service, number]> {
  for (const service of SERVICES) {
    for (let second = 0; second < 3600; second += 97) {
      const epochMs = BEGUN + second * 1000;
      const [train] = trainsAt(service, sideOf, epochMs);
      if (train.speed > 2) yield [service, epochMs];
    }
  }
}

/** How many of a thousand lines that meet `met` others have a modern train. */
function modernOf(met: number): number {
  const dice = Array.from({ length: 1000 }, (_, nth) => nth / 1000);
  return dice.filter((die) => TRAINS[kindBy(met, die)].speed > 3).length;
}

describe("a line's kind of train", () => {
  it('is one of them for every die, its odds together 1', () => {
    for (const end of [0, 1] as const) {
      const all = TRAIN_KINDS.map((kind) => TRAINS[kind].odds[end]);
      const sum = all.reduce((one, other) => one + other, 0);
      assert.ok(Math.abs(sum - 1) < 1e-9);
    }
  });

  it('is the likelier modern the more lines it meets, and never surely', () => {
    const shares = [0, 2, 5, 10, 25].map((met) => modernOf(met));
    for (const [nth, share] of shares.entries())
      assert.ok(nth === 0 || share > (shares[nth - 1] ?? 1000));
    assert.ok((shares[0] ?? 0) > 100 && (shares.at(-1) ?? 1000) < 900);
  });

  it('is never longer than a platform is told to take', () => {
    for (const { carriages } of Object.values(TRAINS)) {
      const [, most] = carriages;
      const ends = fromMiddle(most, most - 1) + COACH.long / 2;
      assert.ok(2 * ends <= LONGEST_TRAIN + 1e-9);
    }
  });
});

describe("a train's carriages", () => {
  it('follow one another along the track, their bogies on it, apart from each other', () => {
    for (const [service, train] of seen()) {
      const carriages = carriagesAt(service, train);
      for (const [nth, { at, along }] of carriages.entries()) {
        const middle = crossingAt(service.line, along).at;
        const off = lengthBetween(at, middle);
        assert.ok(off < TRACK.off + 0.1, `${off} from the tunnel's middle`);
        const next = carriages[nth + 1];
        if (next === undefined) continue;
        const apart = lengthBetween(at, next.at);
        assert.ok(apart > COACH.long + 0.01 && apart < COACH.long + 0.08);
      }
    }
  });

  it('have a frame that goes there and back', () => {
    const [first] = seen();
    assert.ok(first !== undefined);
    const [carriage] = carriagesAt(...first);
    assert.ok(carriage !== undefined);
    const [ahead, off] = inCarriage(
      carriage,
      fromCarriage(carriage, [0.7, -0.2]),
    );
    assert.ok(Math.abs(ahead - 0.7) < 1e-9 && Math.abs(off + 0.2) < 1e-9);
  });
});

describe('what a train runs into', () => {
  it('is whoever stands on its track, however seldom it is looked at', () => {
    let count = 0;
    for (const [service, epochMs] of rushing()) {
      const [ahead] = trainsAt(service, sideOf, epochMs + 3000);
      const [carriage] = carriagesAt(service, ahead);
      assert.ok(carriage !== undefined);
      const { at } = carriage;
      const body = { way: [at, at], hitFrom: 0.03 } as const;
      const often: number[] = [];
      for (let ms = 0; ms < 6000; ms += 16) {
        const hit = strikeBy(service, sideOf, body, [
          epochMs + ms,
          epochMs + ms + 16,
        ]);
        if (hit !== null) often.push(hit.epochMs);
      }
      const once = strikeBy(service, sideOf, body, [epochMs, epochMs + 6000]);
      assert.ok(once !== null && often[0] !== undefined);
      assert.ok(Math.abs(once.epochMs - often[0]) < 600);
      count += 1;
      if (count > 40) break;
    }
    assert.ok(count > 20);
  });

  it('is nobody who stands between the tracks, or on a platform', () => {
    let count = 0;
    for (const [service, epochMs] of rushing()) {
      const [ahead] = trainsAt(service, sideOf, epochMs + 3000);
      const middle = crossingAt(service.line, ahead.along);
      const beside = fromCarriage(middle, [0, 0.72 * ahead.heading]);
      for (const at of [middle.at, beside]) {
        const body = { way: [at, at], hitFrom: 0.03 } as const;
        const span = [epochMs, epochMs + 6000] as const;
        // A train on its way over the points is over the middle too.
        if (Math.abs(ahead.along - (service.table.stands[0] ?? 0)) < 40)
          continue;
        const hit = strikeBy(service, sideOf, body, span);
        assert.ok(hit === null, `${service.line.number}`);
      }
      count += 1;
      if (count > 40) break;
    }
  });
});

describe("a service's dice", () => {
  it('say the same whoever rolls them', () => {
    const [service] = SERVICES;
    assert.ok(service !== undefined);
    assert.deepEqual(serviceOf(service.line.number), service);
  });
});
