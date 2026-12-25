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

/** The first sound of a voice that hears of a game only as it is in `stands`. */
function beginsWith(number: string, stands: Partial<Standing>) {
  const { tape, playOn } = machineOf(number);
  const voice = playOn(tape);
  for (let at = 0; at < 4; at += FRAME) {
    tape.wind(at);
    // Half won already, since some tunes keep silent until the game is stirred.
    voice.follow({ ...FRESH, progress: 0.5, ...stands });
  }
  return tape.puts.toSorted((a, b) => a.startsAt - b.startsAt)[0];
}

/** The last second at which any of `samples` is heard. */
const lastHeard = (samples: Float32Array): number =>
  samples.findLastIndex((sample) => sample !== 0) / RATE;

describe('a game that goes on elsewhere', () => {
  for (const number of MACHINES) {
    it(`is heard to: machine ${number}`, () => {
      const [cut, entered, left] = ([null, 'enter', 'leave'] as const).map(
        (what) => {
          const { tape, playOn } = machineOf(number);
          const voice = playOn(tape);
          for (let at = 0; at < 3; at += FRAME) {
            tape.wind(at);
            voice.follow(FRESH);
          }
          if (what !== null) voice.hear(what, YOU);
          voice.stop();
          return lastHeard(tape.mixed(6));
        },
      );
      assert.ok((cut ?? 9) < 3.01, String(cut));
      for (const heard of [entered, left]) {
        assert.ok((heard ?? 0) > 3.4, String(heard));
        assert.ok((heard ?? 9) < 4.4, String(heard));
      }
    });
  }

  it('drops a coin into a new game alone', () => {
    for (const number of MACHINES) {
      const coin = beginsWith(number, {});
      const start = beginsWith(number, { nthRound: 2 });
      assert.notDeepEqual(coin, start);
      // Come to with a score or a life fewer, it is one that goes on as well.
      for (const stands of [{ score: 10 }, { lives: 2 }]) {
        assert.notDeepEqual(beginsWith(number, stands), coin);
      }
    }
  });

  it('is taken up again at once by whoever comes back out', () => {
    for (const number of MACHINES) {
      const back = beginsWith(number, { ticks: 300 });
      assert.ok((back?.startsAt ?? 9) < 0.5, String(back?.startsAt));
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
