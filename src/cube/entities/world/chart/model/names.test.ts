import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TOWN } from '../../line';
import { kindTold, namesOn, type Ranked } from './names';

/** As many towns as the metro's floor has. */
const TOWNS = 2 ** 18;
const { nameOf, rankedBy } = namesOn(TOWNS);

/** Every station a town may have. */
const allOf = (town: number): Ranked[] =>
  (
    [
      ['hub', 1],
      ['gate', 4],
      ['end', 15],
      ['plain', (TOWN - 1) ** 2],
    ] as const
  ).flatMap(([kind, most]) =>
    Array.from(
      { length: most },
      (_, inTown): Ranked => ({ kind, town, inTown }),
    ),
  );

const TELLING = { hub: 'Central', gate: 'Gate', end: 'End' } as const;
const toldOf = ({ kind, town, inTown }: Ranked): string =>
  [kind, town, inTown].join('/');

describe('the name of a station', () => {
  it('is two syllables of three letters and a word that says what it is', () => {
    const plain = new Set<string>();
    for (const town of [0, 131_333, TOWNS - 1])
      for (const ranked of allOf(town)) {
        const name = nameOf(ranked);
        assert.match(name, /^[A-Z][a-z]{5} [A-Z][a-z]+$/);
        const after = name.slice(7);
        if (ranked.kind === 'plain') plain.add(after);
        else assert.equal(after, TELLING[ranked.kind]);
      }
    assert.equal(plain.size, 15);
    for (const word of Object.values(TELLING)) assert.ok(!plain.has(word));
  });

  it('has an own word no other in the towns about has, but for a chance one', () => {
    const own = [0, 1, 2, 512, 513, 514]
      .flatMap((east) => allOf(99_000 + east))
      .map((ranked) => nameOf(ranked).slice(0, 6));
    assert.ok(new Set(own).size > 0.98 * own.length);
  });

  it('is found again by its own word, with those that share that, no two alike', () => {
    for (const town of [0, 77_777, 200_001, TOWNS - 1])
      for (const ranked of allOf(town).filter((_, nth) => nth % 9 === 0)) {
        const name = nameOf(ranked);
        const own = name.slice(0, 6).toLowerCase();
        const all = [...rankedBy(own)].flat();
        assert.ok(all.some((one) => toldOf(one) === toldOf(ranked)));
        const names = all.map((one) => nameOf(one));
        assert.equal(new Set(names).size, names.length);
        for (const one of names)
          assert.equal(one.slice(0, 6), name.slice(0, 6));
      }
  });

  it('is looked for under every word that starts so, each once', () => {
    const words = [...rankedBy('rabb')].map(([first]) =>
      first === undefined ? '' : nameOf(first).slice(0, 6),
    );
    assert.equal(words.length, 100);
    assert.equal(new Set(words).size, words.length);
    for (const word of words) assert.match(word, /^Rabb/);
  });

  it('is none where no name starts so', () => {
    for (const start of ['banana', 'rabbits', 'aa'])
      assert.deepEqual([...rankedBy(start)], []);
  });

  it('is one of no kind in a town that has more of its kind than are told of', () => {
    assert.equal(kindTold('end', 14), 'end');
    assert.equal(kindTold('end', 15), 'plain');
    for (const told of [0, 96, 1000])
      assert.equal(kindTold('plain', told), 'plain');
  });

  it('cannot be told apart on a floor with more towns than there are names for', () => {
    assert.throws(() => namesOn(2 ** 20), RangeError);
  });
});
