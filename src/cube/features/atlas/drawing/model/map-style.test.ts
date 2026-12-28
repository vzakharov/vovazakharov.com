import assert from 'node:assert/strict';
import { it } from 'node:test';

import { chooseMapStyle, mapStyleNow, onMapStyle } from './map-style';

it('the style of the map turns at once for all who listen, and is kept until it is put back', (t) => {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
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
  assert.equal(chooseMapStyle('paths'), 'paths');
  assert.deepEqual([...kept.values()], ['paths']);
  assert.throws(() => chooseMapStyle('path'), /rooms.*paths.*default/su);
  assert.equal(chooseMapStyle('default'), 'default');
  assert.equal(kept.size, 0);
  assert.deepEqual(heard, ['paths', 'rooms']);
  unhear();
  assert.equal(chooseMapStyle(), 'paths');
  assert.equal(chooseMapStyle(), 'rooms');
  assert.deepEqual([...kept.values()], ['rooms']);
  assert.equal(heard.length, 2);
});
