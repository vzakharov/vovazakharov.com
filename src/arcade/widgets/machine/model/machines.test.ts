import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { findFor, PAD } from '@/arcade/entities/game';

import type { Answer, Ask } from './asks';
import type { Machine } from './machine';
import { createMachines } from './machines';

const nothing = (): void => {
  // Nothing comes of it.
};

/** A critic that answers on the spot. */
function promptCritic(): Worker {
  const target = new EventTarget();
  const postMessage = (ask: Ask): void => {
    assert.ok(ask.ask === 'find');
    const { key, slot } = ask;
    const data: Answer = { key, found: findFor(slot) };
    target.dispatchEvent(Object.assign(new Event('message'), { data }));
  };
  return Object.assign(target, {
    postMessage,
    terminate: nothing,
    onmessage: null,
    onmessageerror: null,
    onerror: null,
  });
}

const machineAt = (number: string): Machine =>
  createMachines({ summon: promptCritic }).at({ number, strangeness: 0 });

/** The glass of `machine` once somebody has stood before it at each of `clocks`, in seconds. */
function seen(machine: Machine, clocks: readonly number[]): Uint8ClampedArray {
  const glass = blankGlass();
  for (const clock of clocks) machine.show(clock * 1000, glass);
  return glass.pixels;
}

/** More looks than any play so far takes to run past somebody who has just come. */
const LOOKS = 100;

describe('createMachines', () => {
  it('shows whoever passes the same glass, whenever they came', () => {
    const [stood, came] = [machineAt('3'), machineAt('3')];
    for (let now = 5000; now < 5048; now += 6) {
      const before = Array.from({ length: 30 }, (_, nth) => now - 6 + nth / 5);
      assert.deepEqual(
        seen(
          came,
          Array.from({ length: LOOKS }, () => now),
        ),
        seen(stood, [...before, now]),
      );
    }
  });

  it('plays whatever is pressed, and has the expert play', () => {
    const machine = machineAt('1');
    const glass = blankGlass();
    const [play, demo] = [machine.play(null), machine.demo(null)];
    assert.ok(play !== null && demo !== null);
    for (const input of [0, PAD.button]) play.frame(0.1, input, glass);
    for (let nth = 0; nth < 100; nth += 1) {
      play.frame(0.1, PAD.left, glass);
      demo.frame(0.1, 0, glass);
    }
    assert.ok(play.standing().tick > 0);
    assert.ok(demo.standing().progress > 0);
  });

  it('holds what a sentence says, or says why it cannot', () => {
    const machines = createMachines({
      summon: () => Object.assign(promptCritic(), { postMessage: nothing }),
    });
    const text = 'hunt by shoot against marchers as rail in open #7';
    const machine = machines.saying(text);
    assert.ok('held' in machine);
    assert.equal(machine.held()?.text, text);
    assert.equal(machine.demo(null), null);
    const trouble = machines.saying('hunt by sneezing');
    assert.deepEqual(trouble, { unknown: ['sneezing'] });
  });
});
