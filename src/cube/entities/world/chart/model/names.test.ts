import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type AfterDie,
  afterOf,
  isSamePlace,
  namesOn,
  type StopNumber,
} from './names';

/** The crossroads along a side of the metro's floor, and its places for a station. */
const ACROSS = 2 ** 13 + 1;
const PLACES = { plain: ACROSS ** 2, hub: 2 ** 18, gate: 2 ** 20 } as const;
const dieOf: AfterDie = (own, nth) =>
  (Math.imul(own ^ (nth * 7919), 2_654_435_761) ^ (own >>> 7)) >>> 3;
const { nameOf, numberedBy } = namesOn(PLACES, dieOf);

const at = (i: number, j: number): StopNumber => ({
  kind: 'plain',
  number: j * ACROSS + i,
});

/** Places all over the floor, of every kind. */
const SOME: readonly StopNumber[] = (['plain', 'hub', 'gate'] as const).flatMap(
  (kind) =>
    Array.from({ length: 400 }, (_, nth) => ({
      kind,
      number: Math.floor(((PLACES[kind] - 1) * nth) / 399),
    })),
);

const TELLING = { hub: 'Central', gate: 'Gate' } as const;
const endAt = (numbered: StopNumber): StopNumber => ({
  ...numbered,
  kind: 'end',
});

describe('the name of a station', () => {
  it('is two syllables of three letters and a word that says what it is', () => {
    const plain = new Set<string>();
    for (const numbered of SOME) {
      const name = nameOf(numbered);
      assert.match(name, /^[A-Z][a-z]{5} [A-Z][a-z]+$/);
      const after = name.slice(7);
      if (numbered.kind === 'hub' || numbered.kind === 'gate')
        assert.equal(after, TELLING[numbered.kind]);
      else plain.add(after);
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
        endAt(at(1118, 564)),
      ].map((numbered) => nameOf(numbered)),
      [
        'Megyuk Park',
        'Xutgep Hill',
        'Nokpiw Wharf',
        'Qamdek Hill',
        'Hubgeq Central',
        'Zoywiy Central',
        'Merxur Gate',
        'Xutgep Brink',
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

  it('has words of an end’s own after the first, which is as ever', () => {
    const [plain, ends] = [new Set<string>(), new Set<string>()];
    for (const numbered of SOME.filter(({ kind }) => kind === 'plain')) {
      const [name, end] = [nameOf(numbered), nameOf(endAt(numbered))];
      assert.equal(end.slice(0, 7), name.slice(0, 7));
      plain.add(name.slice(7));
      ends.add(end.slice(7));
    }
    assert.ok(ends.has('End') && ends.size > 10);
    assert.deepEqual([...plain.intersection(ends)], []);
  });

  it('is found again by its own word, with those that share that, no two alike', () => {
    for (const numbered of SOME.filter((_, nth) => nth % 9 === 0)) {
      const name = nameOf(numbered);
      const own = name.slice(0, 6).toLowerCase();
      const all = [...numberedBy(own)].flat();
      assert.ok(all.some((one) => isSamePlace(one, numbered)));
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
    assert.throws(
      () => namesOn({ ...PLACES, hub: 2 ** 22 }, dieOf),
      RangeError,
    );
  });
});

describe('the word after a station’s own', () => {
  const ROUNDS = 5;
  const WORDS = ['Park', 'Lane', 'Hill', 'Road', 'Yard', 'Wood', 'Mill'];
  const OWNS = Array.from({ length: 3000 }, (_, nth) => nth * 1319 + 7);
  const dealt = (words: readonly string[]): string[] =>
    OWNS.flatMap((own) =>
      Array.from({ length: ROUNDS }, (_, round) =>
        afterOf(
          words,
          { ownNumber: own, nthSharing: round, rounds: ROUNDS },
          dieOf,
        ),
      ),
    );
  const before = dealt(WORDS);

  it('is never one for two that share their own, and is any about as often', () => {
    for (const nth of OWNS.keys()) {
      const few = before.slice(nth * ROUNDS, (nth + 1) * ROUNDS);
      assert.equal(new Set(few).size, ROUNDS);
    }
    for (const all of Map.groupBy(before, (word) => word).values()) {
      const share = all.length / before.length;
      assert.ok(Math.abs(share * WORDS.length - 1) < 0.1);
    }
  });

  it('changes, once there is one more, only where that one is', () => {
    const after = dealt([...WORDS, 'Cross']);
    const renamed = after.filter((word, nth) => word !== before[nth]);
    assert.ok(renamed.every((word) => word === 'Cross'));
    const share = renamed.length / before.length;
    assert.ok(Math.abs(share * (WORDS.length + 1) - 1) < 0.1);
  });

  it('changes, once one is put in another’s place, only where that was', () => {
    const after = dealt(WORDS.with(3, 'Cross'));
    for (const [nth, word] of after.entries())
      assert.equal(word, before[nth] === 'Road' ? 'Cross' : before[nth]);
  });
});
