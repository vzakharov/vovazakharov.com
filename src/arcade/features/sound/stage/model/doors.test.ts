import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { once } from '@/arcade/shared/steps';
import { type Standing, YOU } from '@/arcade/entities/game';

import { EVERYTHING, FRESH } from '../../games.test-kit';
import { awaited } from './conduct';
import { onTape } from './making';

const RATE = 22_050;
const FRAME = 1 / 60;

const MACHINES = ['1', '2', '3', '4', '5', '6'];

const machineOf = (number: string) =>
  onTape({ design: EVERYTHING, rolls: rollsOf(number) }, RATE);

/** When a voice first heard of a game as it is in `stands` begins to sound. */
function beginsAt(number: string, stands: Partial<Standing>): number {
  const { tape, playOn } = machineOf(number);
  const voice = playOn(tape);
  for (let at = 0; at < 4; at += FRAME) {
    tape.wind(at);
    // Half won already, since some tunes keep silent until the game is stirred.
    voice.follow({ ...FRESH, progress: 0.5, ...stands });
  }
  return Math.min(...tape.puts.map(({ startsAt }) => startsAt));
}

/** The last second at which any of `samples` is heard. */
const lastHeard = (samples: Float32Array): number =>
  samples.findLastIndex((sample) => sample !== 0) / RATE;

describe('a game that goes on elsewhere', () => {
  for (const number of MACHINES) {
    it(`is heard to: machine ${number}`, () => {
      const [cut, entered] = [false, true].map((enters) => {
        const { tape, playOn } = machineOf(number);
        const voice = playOn(tape);
        for (let at = 0; at < 3; at += FRAME) {
          tape.wind(at);
          voice.follow(FRESH);
        }
        if (enters) voice.hear('enter', YOU);
        voice.stop();
        return lastHeard(tape.mixed(6));
      });
      assert.ok((cut ?? 9) < 3.01, String(cut));
      assert.ok((entered ?? 0) > 3.2, String(entered));
      assert.ok((entered ?? 9) < 4, String(entered));
    });
  }

  it('drops a coin into a new game alone', () => {
    for (const number of MACHINES) {
      const coin = beginsAt(number, {});
      assert.ok(coin < 0.1, String(coin));
      // Come to with a score, a life fewer, or in a later round, it waits for the last to be over.
      for (const stands of [{ score: 10 }, { lives: 2 }, { nthRound: 2 }]) {
        const entered = beginsAt(number, stands);
        assert.ok(entered > 0.4 && entered < 1, String(entered));
      }
    }
  });

  it('comes back out later for whoever has lost in there', () => {
    for (const number of MACHINES) {
      const [won, lost] = [true, false].map((safe) =>
        beginsAt(number, { ticks: 300, safe }),
      );
      assert.ok((won ?? 9) < (lost ?? 0), `${String(won)} ${String(lost)}`);
    }
  });

  it('ends once for whoever had no life left to lose in there', () => {
    const { tape, playOn } = machineOf('3');
    const voice = playOn(tape);
    const out = { ...FRESH, ticks: 300, lives: 0 };
    voice.follow(out);
    tape.wind(FRAME);
    voice.follow({ ...out, status: 'lost' });
    // Their end was heard behind the door; what is left to sound is the game's.
    assert.equal(tape.puts.length, 0);
  });
});

describe('a voice whose rig is not made', () => {
  it('is silent until it is, and then begins as its game did', () => {
    const { rig, tape } = machineOf('3');
    const making = once(
      (function* () {
        for (let n = 0; n < 3; n += 1) {
          const until = performance.now() + 6;
          while (performance.now() < until);
          yield;
        }
        return rig;
      })(),
    );
    const voice = awaited(making(), tape, EVERYTHING);
    let frames = 0;
    for (; tape.puts.length === 0 && frames < 20; frames += 1) {
      tape.wind(frames * FRAME);
      voice.hear('die', YOU);
      // It scores before it is heard, and is a new game's all the same.
      voice.follow({ ...FRESH, ticks: frames, score: frames });
    }
    assert.ok(frames > 1 && frames < 20, String(frames));
    const began = (frames - 1) * FRAME;
    assert.ok((tape.puts[0]?.startsAt ?? 9) - began < 0.1);
  });

  it('never sounds when it is stopped before that', () => {
    const { rig, tape } = machineOf('3');
    const making = once(
      (function* () {
        yield;
        return rig;
      })(),
    );
    const voice = awaited(making(), tape, EVERYTHING);
    voice.stop();
    voice.follow(FRESH);
    voice.stop();
    assert.equal(tape.puts.length, 0);
  });
});
