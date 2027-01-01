import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Item } from '@/board/entities/item';

import { appendItems } from './board-file.ts';
import {
  type BoardFiles,
  decodeBoardFiles,
  homeOf,
  refiled,
} from './board-files.ts';

const STAMP = { updated: '2026-11-06T22:30:00.000Z', author: 'agent:lead' };
const BOARD = 'b/island.yaml';
const CALLS = 'b/island/calls.yaml';
const STAR = 'b/island/star.yaml';

const zone = (id: string, x: number, w: number): Item => ({
  ...STAMP,
  id,
  kind: 'zone',
  x,
  y: 0,
  w,
  h: 500,
  title: id,
});
const sticky = (id: string, x: number): Item => ({
  ...STAMP,
  id,
  kind: 'sticky',
  x,
  y: 10,
  w: 100,
  color: 'blue',
  text: id,
});

const CALLS_ZONE = zone('z-calls', 0, 1000);
const STAR_ZONE = zone('z-star', 2000, 1000);
const INNER = zone('z-inner', 100, 300);
const ITEMS: Item[] = [CALLS_ZONE, STAR_ZONE, INNER];

/** A board not split yet: everything in its own file. */
const whole = (...items: Item[]): BoardFiles =>
  new Map([[BOARD, appendItems('title: T\nitems: []\n', items)]]);
/** The same board, split. */
const files = (): BoardFiles =>
  refiled(BOARD, whole(sticky('a', 500), CALLS_ZONE, STAR_ZONE));

describe('board files', () => {
  it('homes each item by the zone its top edge sits in', () => {
    const at = (item: Item): string => homeOf(BOARD, item, ITEMS);
    assert.equal(at(CALLS_ZONE), CALLS);
    assert.equal(at(sticky('a', 500)), CALLS);
    assert.equal(at(sticky('b', 2100)), STAR);
    assert.equal(at(sticky('c', 1500)), BOARD);
    assert.equal(at(sticky('d', 150)), 'b/island/inner.yaml');
    const line: Item = { ...STAMP, id: 'l', kind: 'line', from: 'b', to: 'a' };
    assert.equal(homeOf(BOARD, line, [...ITEMS, sticky('b', 2100)]), STAR);
  });

  it('splits a board into its zones, each file opening on its zone', () => {
    const split = files();
    assert.deepEqual([...split.keys()].toSorted(), [BOARD, CALLS, STAR]);
    assert.match(split.get(CALLS) ?? '', /^items:\n {2}- id: z-calls\n/);
    assert.deepEqual(
      decodeBoardFiles(BOARD, split).map((item) => item.id),
      ['z-calls', 'a', 'z-star'],
    );
  });

  it('moves an item that lies in another zone, and leaves a settled board be', () => {
    const before = new Map(files());
    assert.equal(refiled(BOARD, before).size, 0);
    before.set(
      CALLS,
      appendItems(before.get(CALLS) ?? '', [sticky('b', 2100)]),
    );
    const after = refiled(BOARD, before);
    assert.deepEqual([...after.keys()].toSorted(), [CALLS, STAR]);
    assert.doesNotMatch(after.get(CALLS) ?? '', /id: b\n/);
    assert.match(after.get(STAR) ?? '', /id: b\n/);
  });

  it('refuses an id two files both hold', () => {
    const twice = new Map(files());
    twice.set(STAR, twice.get(CALLS) ?? '');
    assert.throws(() => decodeBoardFiles(BOARD, twice), /appears twice/);
  });
});
