import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { placeOf } from '../../chart';
import type { Stands } from './shown';
import {
  map,
  type Mapped,
  shown,
  shownOf,
  SIDE,
  type Side,
  SIZE,
  slanting,
  type Standing,
} from './shown.test-kit';

const EAST: Side = [0, 0, 'east'];
/** Two rooms side by side, both stood in. */
const PAIR: Mapped = {
  walked: [
    [0, 0],
    [1, 0],
  ],
};

/** What the map shows on the way east out of the middle room, where the maze has `stands`. */
function eastward(mapped: Mapped, stands: Stands | null) {
  const [middle] = shown({ ...PAIR, ...mapped }, [[EAST, stands]]);
  const [way] = middle?.ways ?? [];
  assert.ok(way !== undefined);
  return [way.passing, way.drawn];
}

describe('what a map shows at a side of a room', () => {
  it('is what the maze has there now, whatever stood there when it was looked at', () => {
    const looked = { sides: [EAST] };
    assert.deepEqual(eastward(looked, 'nothing'), ['open', null]);
    assert.deepEqual(eastward(looked, 'wall'), ['shut', 'wall']);
    assert.deepEqual(eastward(looked, 'door'), ['shut', 'door']);
  });

  it('is nothing until somebody has looked, or the maze is laid', () => {
    assert.deepEqual(eastward({}, 'wall'), ['unlooked', null]);
    assert.deepEqual(eastward({ sides: [EAST] }, null), ['shut', null]);
  });

  it('is a door opened, and passed, while a door is there', () => {
    const opened = { opened: [EAST] };
    assert.deepEqual(eastward(opened, 'door'), ['open', 'opened']);
    assert.deepEqual(eastward(opened, 'wall'), ['shut', 'wall']);
    assert.deepEqual(eastward(opened, 'nothing'), ['open', null]);
  });

  it('is a portal only once opened, and leads to the room behind it only where one was seen through it', () => {
    assert.deepEqual(eastward({ sides: [EAST] }, 'portal'), ['shut', 'door']);
    const opened = { opened: [EAST] };
    assert.deepEqual(eastward(opened, 'portal'), ['shut', 'portal']);
    const crossed = { ...opened, crossed: [EAST] };
    assert.deepEqual(eastward(crossed, 'portal'), ['open', 'portal']);
  });

  it('is a shut door unless the player opened it, though a look went through', () => {
    assert.deepEqual(eastward({ crossed: [EAST] }, 'door'), ['shut', 'door']);
  });
});

/** How many corners slanted walls take from each of `rooms`, and how many they add. */
const cornersOf = (rooms: ReturnType<typeof shown>) =>
  rooms.map(({ less, more }) => [less.length, more.length]);

describe('a slanted wall on a map', () => {
  /** That of the room east of the middle one, across its south-west corner: the room south of the middle has the floor behind it. */
  const SLANT = { at: [1, 0], corner: 1, isSealed: false } as const;
  const JOINED: readonly Side[] = [EAST, [1, 0, 'south']];
  const standing: Standing = JOINED.map((side) => [side, 'wall']);
  /** The rooms along the bend it was cut for. */
  const bend: Mapped['walked'] = [
    [0, 0],
    [0, 1],
    [1, 1],
  ];
  const slanted = (mapped: Mapped) =>
    shown({ walked: bend, ...mapped }, standing, SIZE, slanting(SLANT));

  it('takes a corner from its room and gives it to the one across it', () => {
    const rooms = slanted({ seen: [[1, 0]], sides: JOINED, crossed: [EAST] });
    assert.deepEqual(cornersOf(rooms), [
      [0, 0],
      [0, 1],
      [0, 0],
    ]);
    const all = slanted({ walked: [...bend, [1, 0]], sides: JOINED });
    assert.deepEqual(cornersOf(all), [
      [0, 0],
      [0, 1],
      [0, 0],
      [1, 0],
    ]);
    const [taken] = all[1]?.more ?? [];
    const [given] = all[3]?.less ?? [];
    assert.ok(taken !== undefined && given !== undefined);
    const { isAlone, ...cut } = taken;
    assert.ok(!isAlone);
    assert.deepEqual(cut, given);
    assert.deepEqual(given.at, all[3]?.at);
  });

  it('is there once both the sides it joins were looked at', () => {
    for (const side of JOINED) {
      assert.deepEqual(cornersOf(slanted({ sides: [side] })), [
        [0, 0],
        [0, 0],
        [0, 0],
      ]);
    }
  });

  it('is drawn by the room that has the floor behind it, where its own is not on the map', () => {
    const [, taker] = slanted({ sides: JOINED });
    assert.deepEqual(
      taker?.more.map(({ isAlone }) => isAlone),
      [true],
    );
  });

  it('leaves of the walls it joins the halves away from the corner', () => {
    const [middle, , last] = slanted({ sides: JOINED });
    assert.deepEqual(middle?.ways[0]?.halves, [true, false]);
    assert.deepEqual(last?.ways[3]?.halves, [false, true]);
  });
});

/** Which rooms of the row through the middle one are shown, by how far east they are. */
const across = (rooms: ReturnType<typeof shown>): number[] =>
  rooms
    .map(({ at }) => Math.round((at.left - 190) / SIDE))
    .toSorted((a, b) => a - b);

/** The first room of a row stood in, and the `more` past it only seen. */
const row = (more: number): Mapped => ({
  walked: [[0, 0]],
  seen: Array.from({ length: more }, (_, i) => [i + 1, 0] as const),
});

describe('the rooms a map shows', () => {
  it('are those only seen too, while the maze joins them to one stood in', () => {
    assert.deepEqual(across(shown(row(4))), [0, 1, 2, 3, 4]);
    const standing: Standing = [[[2, 0, 'east'], 'wall']];
    assert.deepEqual(across(shown(row(4), standing)), [0, 1, 2]);
  });

  it('are always those stood in', () => {
    const standing: Standing = [[EAST, 'wall']];
    assert.deepEqual(across(shown(PAIR, standing)), [0, 1]);
  });

  it('are joined through a door once the player opened it, a portal too', () => {
    for (const stands of ['door', 'portal'] as const) {
      const standing: Standing = [[EAST, stands]];
      const crossed = { ...row(1), crossed: [EAST] };
      for (const only of [row(1), crossed]) {
        assert.deepEqual(across(shown(only, standing)), [0]);
      }
      const opened = { ...row(1), opened: [EAST] };
      assert.deepEqual(across(shown(opened, standing)), [0, 1]);
    }
  });

  it('wait for the maze to be laid as far as it takes to tell', () => {
    const known = map(row(2));
    const unlaid: Standing = [[EAST, null]];
    assert.deepEqual(across(shownOf(known, unlaid)), [0]);
    assert.deepEqual(across(shownOf(known)), [0, 1, 2]);
  });

  it('take in one left out before once the map has the way to it', () => {
    const [here, between, there] = [0, 1, 2].map((east) => {
      const [[key, room] = ['', null]] = map({ seen: [[east, 0]] }).rooms;
      assert.ok(room !== null);
      return { key, room };
    });
    assert.ok(here && between && there);
    const rooms = new Map([here, there].map(({ key, room }) => [key, room]));
    const known = { ...map({}), rooms, walked: new Set([here.key]) };
    assert.deepEqual(across(shownOf(known)), [0]);
    rooms.set(placeOf(between.room), between.room);
    assert.deepEqual(across(shownOf(known)), [0, 1, 2]);
  });
});
