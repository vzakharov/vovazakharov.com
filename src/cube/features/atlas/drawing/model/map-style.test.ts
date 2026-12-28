import assert from 'node:assert/strict';
import { it } from 'node:test';

import { mapStyleNow, onMapStyle, turnMapStyle } from './map-style';

it('the style of the map turns at once for all who listen, and is kept', (t) => {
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
  const unhear = onMapStyle(() => {
    heard.push(mapStyleNow());
  });
  assert.equal(mapStyleNow(), 'rooms');
  assert.equal(turnMapStyle(), 'paths');
  assert.deepEqual([...kept.values()], ['paths']);
  unhear();
  assert.equal(turnMapStyle(), 'rooms');
  assert.deepEqual(heard, ['paths']);
  assert.deepEqual([...kept.values()], ['rooms']);
});
