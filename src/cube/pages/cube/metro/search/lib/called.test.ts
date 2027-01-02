import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { anyStation } from '../../station/index.test-only';
import { firstCalled, stationsCalled } from './called';

const namesOf = (query: string): string[] =>
  [...stationsCalled(query)].flatMap((station) => station?.name ?? []);

describe('the stations a query may mean', () => {
  it('are all those of a word, in any case', () => {
    const names = namesOf('RaBBit');
    assert.ok(names.length > 1);
    for (const name of names) assert.match(name, /^Rabbit [A-Z]/);
  });

  it('have any station among them, by its whole name', () => {
    for (const seed of [1, 2, 3]) {
      const { name, at } = anyStation(seed).station;
      const found = [...stationsCalled(name)].flatMap((one) => one ?? []);
      assert.ok(found.some((one) => one.at.join('/') === at.join('/')));
    }
  });

  it('are one of each word that starts so, where the word is not whole', () => {
    const names = namesOf('rab');
    assert.equal(names.length, 6);
    assert.equal(new Set(names.map((name) => name.slice(0, 6))).size, 6);
    for (const name of names) assert.match(name, /^Rab/);
  });

  it('are those with a word after their own, asked for alone or with a start', () => {
    for (const query of ['court', 'cour'])
      assert.match(firstCalled(query)?.name ?? '', / Court$/);
    assert.match(firstCalled('b court')?.name ?? '', /^B.* Court$/);
  });

  it('are none where nothing is asked, or no station could be called so', () => {
    for (const query of ['', ' 12 ', 'banana', 'rabbits', 'rabbit burrow'])
      assert.equal(firstCalled(query), null);
  });
});
