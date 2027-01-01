import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Crossroads } from '../../line';
import { stationName } from './names';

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
