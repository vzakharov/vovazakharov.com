import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { namesOn, type Numbered } from './names';

/** The crossroads along a side of the metro's floor, and its places for a station. */
const ACROSS = 2 ** 13 + 1;
const PLACES = { plain: ACROSS ** 2, hub: 2 ** 18, gate: 2 ** 20 } as const;
const { nameOf, numberedBy } = namesOn(PLACES);

const at = (i: number, j: number): Numbered => ({
  kind: 'plain',
  number: j * ACROSS + i,
});
const keyOf = ({ kind, number }: Numbered): string => `${kind}/${number}`;

/** Places all over the floor, of every kind. */
const SOME: readonly Numbered[] = (['plain', 'hub', 'gate'] as const).flatMap(
  (kind) =>
    Array.from({ length: 400 }, (_, nth) => ({
      kind,
      number: Math.floor(((PLACES[kind] - 1) * nth) / 399),
    })),
);

const TELLING = { hub: 'Central', gate: 'Gate' } as const;

describe('the name of a station', () => {
  it('is two syllables of three letters and a word that says what it is', () => {
    const plain = new Set<string>();
    for (const numbered of SOME) {
      const name = nameOf(numbered);
      assert.match(name, /^[A-Z][a-z]{5} [A-Z][a-z]+$/);
      const after = name.slice(7);
      if (numbered.kind === 'plain') plain.add(after);
      else assert.equal(after, TELLING[numbered.kind]);
    }
    assert.equal(plain.size, 17);
    for (const word of Object.values(TELLING)) assert.ok(!plain.has(word));
  });

  // People find their way by these and send one another to them. A change that
  // fails this calls every station on the floor something else.
  it('is the one its place has always had', () => {
    assert.deepEqual(
      [
        at(1, 1),
        at(1118, 564),
        at(4096, 4096),
        at(8191, 8191),
        { kind: 'hub', number: 0 } as const,
        { kind: 'hub', number: 131_333 } as const,
        { kind: 'gate', number: 1_048_575 } as const,
      ].map((numbered) => nameOf(numbered)),
      [
        'Megyuk Park',
        'Xutgep Hill',
        'Nokpiw Wharf',
        'Qamdek Hill',
        'Hubgeq Central',
        'Zoywiy Central',
        'Merxur Gate',
      ],
    );
  });

  it('begins as no other does for 40 crossroads about', () => {
    for (const [i, j] of [
      [50, 50],
      [1118, 564],
      [8000, 8100],
    ] as const) {
      const about = Array.from({ length: 41 ** 2 }, (_, nth) =>
        nameOf(at(i + (nth % 41), j + Math.floor(nth / 41))).slice(0, 3),
      );
      assert.equal(new Set(about).size, about.length);
    }
  });

  it('is found again by its own word, with those that share that, no two alike', () => {
    for (const numbered of SOME.filter((_, nth) => nth % 9 === 0)) {
      const name = nameOf(numbered);
      const own = name.slice(0, 6).toLowerCase();
      const all = [...numberedBy(own)].flat();
      assert.ok(all.some((one) => keyOf(one) === keyOf(numbered)));
      const names = all.map((one) => nameOf(one));
      assert.equal(new Set(names).size, names.length);
      for (const one of names) assert.equal(one.slice(0, 6), name.slice(0, 6));
    }
  });

  it('is looked for under every word that starts so, each once', () => {
    const words = [...numberedBy('rabb')].map(([first]) =>
      first === undefined ? '' : nameOf(first).slice(0, 6),
    );
    assert.equal(words.length, 100);
    assert.equal(new Set(words).size, words.length);
    for (const word of words) assert.match(word, /^Rabb/);
  });

  it('is none where no name starts so', () => {
    for (const start of ['banana', 'rabbits', 'aa'])
      assert.deepEqual([...numberedBy(start)], []);
  });

  it('cannot be told apart on a floor with more places than there are names for', () => {
    assert.throws(() => namesOn({ ...PLACES, hub: 2 ** 22 }), RangeError);
  });
});
