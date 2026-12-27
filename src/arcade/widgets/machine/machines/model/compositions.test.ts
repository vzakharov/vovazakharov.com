import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { composedOf } from '@/arcade/features/sound';

import type { SoundAsk } from '../../asks';
import { composerOf as composerAt } from '../../composer/index.test-only';
import { holdingOf } from '../../holding';
import { promptWorker } from '../../workers.test-kit';
import { compositionsBy } from './compositions';

const TEXT = 'hunt by shoot against marchers as rail in open #7';
const RATE = 8000;

function actOf(text: string) {
  const holding = holdingOf(text);
  assert.ok('game' in holding);
  const { design, words } = holding;
  return { design, name: words.title, rolls: rollsOf('7').under('sound') };
}

describe('compositionsBy', () => {
  it('hands over what the page would have composed itself', () => {
    const { composerOf } = compositionsBy(() => promptWorker(composerAt()));
    const { name, ...act } = actOf(TEXT);
    const [here, there] = [
      composedOf({ ...act, name }),
      composerOf(TEXT, 0, name),
    ];
    assert.deepEqual(there.score(RATE).next(), {
      done: true,
      value: here.score(RATE),
    });
    assert.deepEqual(there.call(1, RATE).next(), {
      done: true,
      value: here.call(1, RATE),
    });
  });

  it('waits for what has yet to come, and asks for it once', () => {
    const asks: SoundAsk[] = [];
    const { composerOf } = compositionsBy(() => {
      const worker = promptWorker(null);
      worker.postMessage = (ask: SoundAsk) => {
        asks.push(ask);
      };
      return worker;
    });
    const score = composerOf(TEXT, 0, 'NAME').score(RATE);
    assert.equal(asks.length, 0);
    for (let n = 0; n < 3; n += 1) {
      assert.deepEqual(score.next(), { done: false, value: 'waits' });
    }
    assert.equal(asks.length, 1);
  });
});
