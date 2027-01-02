import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Crossroads } from '../../line';
import { crossroadsNamed, stationName } from './names';

const patchFrom = ([i, j]: Crossroads, across: number): Crossroads[] =>
  Array.from({ length: across * across }, (_, nth) => [
    i + (nth % across),
    j + Math.floor(nth / across),
  ]);

describe('the name of a station', () => {
  it('is two syllables of three letters and a word', () => {
    for (const at of patchFrom([8189, 8189], 4))
      assert.match(stationName(at, 'plain', 7), /^[A-Z][a-z]{5} [A-Z][a-z]+$/);
  });

  it('is no other station’s for a long way round', () => {
    for (const corner of [[0, 0] as const, [4100, 4060] as const]) {
      const names = patchFrom(corner, 200).map((at) =>
        stationName(at, 'plain', 0),
      );
      assert.equal(new Set(names).size, names.length);
    }
  });

  it('says what the station is, and nothing where there is nothing to say', () => {
    const at = [4096, 4096] as const;
    const after = (['hub', 'gate', 'end'] as const).map((kind) =>
      stationName(at, kind, 3).split(' ').at(1),
    );
    assert.deepEqual(after, ['Central', 'Gate', 'End']);
    const words = Array.from({ length: 28 }, (_, word) =>
      stationName(at, 'plain', word).split(' ').at(1),
    );
    assert.equal(new Set(words).size, 14);
  });
});

describe('the crossroads of a name', () => {
  it('have the one it was made at among them, and none of another name', () => {
    for (const at of patchFrom([8189, 8189], 4)) {
      const name = stationName(at, 'hub', 0);
      const own = name.slice(0, 6).toLowerCase();
      const all = [...crossroadsNamed(own)].flatMap((named) => [...named]);
      assert.ok(all.some((one) => one.join('/') === at.join('/')));
      for (const one of all) assert.equal(stationName(one, 'hub', 0), name);
    }
  });

  it('are of every word that starts so, each once', () => {
    const words = [...crossroadsNamed('rabb')].map(([at]) =>
      at === undefined ? '' : stationName(at, 'hub', 0),
    );
    assert.equal(new Set(words).size, words.length);
    assert.equal(words.length, 100);
    for (const word of words) assert.match(word, /^Rabb/);
  });

  it('are none where no name starts so', () => {
    for (const start of ['banana', 'rabbits', 'aa'])
      assert.deepEqual([...crossroadsNamed(start)], []);
  });
});
