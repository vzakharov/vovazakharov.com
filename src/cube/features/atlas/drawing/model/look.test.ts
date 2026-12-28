import assert from 'node:assert/strict';
import { it } from 'node:test';

import { lookNow, onLook, turnLook } from './look';

it('the look turns at once for all who listen, and is kept', (t) => {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  t.after(() => Reflect.deleteProperty(globalThis, 'localStorage'));
  const heard: string[] = [];
  const unhear = onLook(() => {
    heard.push(lookNow());
  });
  assert.equal(lookNow(), 'paths');
  assert.equal(turnLook(), 'rooms');
  assert.deepEqual([...kept.values()], ['rooms']);
  unhear();
  assert.equal(turnLook(), 'paths');
  assert.deepEqual(heard, ['rooms']);
  assert.deepEqual([...kept.values()], ['paths']);
});
