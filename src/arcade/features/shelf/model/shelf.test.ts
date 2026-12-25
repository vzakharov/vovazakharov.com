import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bestIn, gamesFrom, type Played, shelved } from './shelf';

const played = (text: string, own: Partial<Played> = {}): Played => ({
  text,
  title: text.toUpperCase(),
  nth: 3,
  best: 100,
  isFeat: false,
  ...own,
});

describe('gamesFrom', () => {
  it('keeps what is whole and drops what is damaged', () => {
    const good = played('hunt #1');
    const kept = [
      good,
      { ...good, best: 'many' },
      { ...good, text: '' },
      { ...good, nth: 1.5 },
      null,
      7,
      played('gather #2', { nth: null }),
    ];
    assert.deepEqual(gamesFrom(kept), [
      good,
      played('gather #2', { nth: null }),
    ]);
  });

  it('is empty for anything that is no list', () => {
    for (const raw of [undefined, null, 'x', { games: [] }, 4]) {
      assert.deepEqual(gamesFrom(raw), []);
    }
  });
});

describe('shelved', () => {
  it('puts a game first, with the best of all its plays', () => {
    const games = [played('a'), played('b', { best: 500, isFeat: true })];
    assert.deepEqual(shelved(games, played('b', { best: 20, nth: null })), [
      played('b', { best: 500, isFeat: true }),
      played('a'),
    ]);
  });

  it('keeps every place in the cube a game was played at, once each', () => {
    const first = shelved([], played('a', { places: ['10/4/7/0'] }));
    const again = shelved(first, played('a', { places: ['10/4/7/0'] }));
    const twin = shelved(again, played('a', { places: ['10/9/2/3'] }));
    const elsewhere = shelved(twin, played('a'));
    assert.deepEqual(elsewhere[0]?.places, ['10/4/7/0', '10/9/2/3']);
  });

  it('knows no place for a game played outside the cube, nor asks one of an old record', () => {
    const old = gamesFrom([played('a')]);
    assert.equal(old.length, 1);
    assert.ok(!('places' in (shelved(old, played('a'))[0] ?? {})));
  });

  it('forgets the oldest, but no feat', () => {
    let games = [played('feat', { isFeat: true }), played('old')];
    for (let nth = 0; nth < 100; nth += 1) {
      games = shelved(games, played(`game ${String(nth)}`));
    }
    const texts = games.map(({ text }) => text);
    assert.ok(texts.includes('feat'));
    assert.ok(!texts.includes('old'));
    assert.equal(texts[0], 'game 99');
  });
});

describe('bestIn', () => {
  it('is the best score of that game alone', () => {
    const games = [played('a', { best: 40 }), played('b', { best: 7 })];
    assert.equal(bestIn(games, 'b'), 7);
    assert.equal(bestIn(games, 'c'), null);
  });
});
