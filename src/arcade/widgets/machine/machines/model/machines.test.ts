import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { blankGlass } from '@/arcade/shared/glass';
import { finished } from '@/arcade/shared/steps';
import { PAD } from '@/arcade/entities/game';

import type { Answer, Ask, Moment, Order } from '../../asks';
import { answered } from '../../critic/index.test-only';
import { painterOf } from '../../painter/index.test-only';
import { promptWorker } from '../../workers.test-kit';
import type { Machine } from './machine';
import { createMachines } from './machines';

const engage = (): Worker => promptWorker(painterOf());
/** A critic that keeps nothing of earlier visits. */
const summon = (): Worker =>
  promptWorker((told: Ask | Order): Answer | undefined => {
    if ('order' in told) return undefined;
    if (told.ask === 'recall') return { ...pick(told, 'key'), found: null };
    return finished(answered(told));
  });

const machineAt = (number: string): Machine =>
  createMachines({ summon, engage }).at({ number, strangeness: 0 });

/** The glass of `machine` once somebody has stood before it at each of `moments`. */
function seen(machine: Machine, moments: readonly Moment[]): Uint8ClampedArray {
  const glass = blankGlass();
  for (const moment of moments) {
    // The painter is asked, and what it painted is there the next time.
    machine.show(moment, glass);
    assert.ok(machine.show(moment, glass));
  }
  return glass.pixels;
}

const clocks = (from: number): Moment[] =>
  Array.from({ length: 30 }, (_, nth) => ({
    epochMs: (from + nth / 5) * 1000,
  }));

const at = (seconds: number): Moment => ({
  epochMs: 5_000_000 + seconds * 1000,
});

describe('createMachines', () => {
  for (const [half, from] of [
    ['first', 5000],
    ['second', 5024],
  ] as const) {
    it(`shows whoever passes the same glass, whenever they came: the ${half} half of its round`, () => {
      const [stood, came] = [machineAt('3'), machineAt('3')];
      for (let now = from; now < from + 24; now += 6) {
        const last = { epochMs: now * 1000 };
        const before = [...clocks(now - 6), last];
        assert.deepEqual(seen(came, [last]), seen(stood, before));
      }
    });
  }

  it('shows no picture of another time', () => {
    const machine = machineAt('3');
    const glass = blankGlass();
    machine.show({ sinceTitleMs: 9000 }, glass);
    assert.ok(!machine.show({ sinceTitleMs: 0 }, glass));
    assert.deepEqual(glass, blankGlass());
    assert.ok(machine.show({ sinceTitleMs: 0 }, glass));
    assert.notDeepEqual(glass, blankGlass());
  });

  it('shows whoever stood there all along a picture that was long in coming', () => {
    const painter = promptWorker(null);
    const paint = painterOf();
    const asks: Array<Parameters<typeof paint>[0]> = [];
    painter.postMessage = (ask: Parameters<typeof paint>[0]) => {
      asks.push(ask);
    };
    const machine = createMachines({ summon, engage: () => painter }).at({
      number: '3',
      strangeness: 0,
    });
    const glass = blankGlass();
    for (const seconds of [0, 1.5, 3, 4.5]) {
      assert.ok(!machine.show(at(seconds), glass));
    }
    for (const ask of asks) {
      const data = paint(ask);
      painter.dispatchEvent(Object.assign(new Event('message'), { data }));
    }
    assert.ok(machine.show(at(6), glass));
    assert.notDeepEqual(glass, blankGlass());
  });

  it('says it is out of order once a worker has failed to come', () => {
    const critic = promptWorker(null);
    const machine = createMachines({ summon: () => critic, engage }).at({
      number: '3',
      strangeness: 0,
    });
    const [starting, broken] = [blankGlass(), blankGlass()];
    const moment = { epochMs: 5_000_000 };
    machine.show(moment, starting);
    assert.ok(machine.show(moment, starting));
    critic.dispatchEvent(new Event('error'));
    assert.ok(machine.show(moment, broken));
    assert.notDeepEqual(broken, starting);
  });

  it('is lettered with its name once its game has been found', () => {
    const searching = createMachines({
      summon: () => promptWorker(null),
      engage,
    }).at({ number: '3', strangeness: 0 });
    const panel = blankGlass(320, 80);
    for (const [machine, isNamed] of [
      [searching, false],
      [machineAt('3'), true],
    ] as const) {
      machine.marquee(panel);
      assert.equal(machine.marquee(panel), isNamed);
    }
  });

  it('plays whatever is pressed, and has the expert play', () => {
    const machine = machineAt('2');
    const glass = blankGlass();
    const [play, demo] = [machine.play(null), machine.demo(null)];
    assert.ok(play !== null && demo !== null);
    for (const input of [0, PAD.button]) play.frame(0.1, input, glass);
    for (let nth = 0; nth < 100; nth += 1) {
      play.frame(0.1, PAD.left, glass);
      demo.frame(0.1, 0, glass);
    }
    assert.ok(play.standing().ticks > 0);
    assert.ok(demo.standing().progress > 0);
  });

  it('holds what a sentence says, or says why it cannot', () => {
    const machines = createMachines({ summon: () => promptWorker(null) });
    const text = 'hunt by shoot against marchers as rail in open #7';
    const machine = machines.saying(text);
    assert.ok('held' in machine);
    assert.equal(machine.held()?.text, text);
    assert.equal(machine.demo(null), null);
    const trouble = machines.saying('hunt by sneezing');
    assert.deepEqual(trouble, { unknown: ['sneezing'] });
  });
});
