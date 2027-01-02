import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setTimeout as after } from 'node:timers/promises';

import type { Put } from './asked-worker';
import { answerWith } from './worker-answers';

type Lengths = { question: string; answer: { of: string } };

describe('a worker’s answers', () => {
  it('come one at a time, what is urgent first, else in the order asked', async (t) => {
    const hears: Array<(event: { data: Put<string> }) => void> = [];
    const answered: unknown[] = [];
    Object.assign(globalThis, {
      addEventListener: (_: string, hear: (typeof hears)[number]) => {
        hears.push(hear);
      },
      postMessage: (answer: unknown) => {
        answered.push(answer);
      },
    });
    t.after(() => {
      Reflect.deleteProperty(globalThis, 'addEventListener');
      Reflect.deleteProperty(globalThis, 'postMessage');
    });
    answerWith<Lengths>((question) => {
      if (question === 'impossible') throw new Error('cannot be told');
      return { answer: { of: question }, transfer: [] };
    });
    const ask = (question: string, isUrgent = false): void => {
      for (const hear of hears) hear({ data: { question, isUrgent } });
    };
    for (const question of ['first', 'second', 'impossible']) ask(question);
    ask('wanted now', true);
    await after(50);
    assert.deepEqual(answered, [
      { of: 'wanted now' },
      { of: 'first' },
      { of: 'second' },
      { failed: 'cannot be told' },
    ]);
    ask('one more');
    await after(50);
    assert.deepEqual(answered.at(-1), { of: 'one more' });
  });
});
