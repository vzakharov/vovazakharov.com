import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migratedOver } from './migration.test-kit';

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

/** A room of Anna's. */
const annas = (room: string) => ({
  about: 'room',
  room,
  owner: ANNA,
  receipt: { by: ANNA, paid: 99, at: 5 },
});

const migratedFrom = (...entries: Parameters<typeof migratedOver>[1]) =>
  migratedOver('0010_moved-rooms', entries);

/** Where the rooms of `entries` are, and whose. */
const roomsIn = (entries: ReturnType<typeof migratedOver>) =>
  entries.flatMap((entry) =>
    entry.about === 'room' ? [[entry.room, entry.owner]] : [],
  );

describe('the migration of rooms bought in the maze before', () => {
  it('moves one with its owner and receipt, and tells that nobody has the old one', () => {
    const find = { about: 'find', room: '10/104/116' };
    const [found, moved, gone, ...rest] = migratedFrom(
      annas('10/104/116'),
      find,
    );
    assert.deepEqual(found, { ...find, seq: 2 });
    assert.deepEqual(moved, { ...annas('10/105/116'), seq: 3 });
    const thing = 'room/10/104/116';
    assert.deepEqual(gone, { about: 'undone', thing, seq: 4 });
    assert.deepEqual(rest, []);
  });

  it('leaves be a room it does not name', () => {
    const own = annas('10/1/1');
    assert.deepEqual(migratedFrom(own), [{ ...own, seq: 1 }]);
  });

  it('leaves one be whose new room somebody else has', () => {
    const boriss = { ...annas('10/105/116'), owner: BORIS };
    assert.deepEqual(roomsIn(migratedFrom(annas('10/104/116'), boriss)), [
      ['10/104/116', ANNA],
      ['10/105/116', BORIS],
    ]);
  });

  it('moves one to where a room was bought and undone', () => {
    const undone = { about: 'undone', thing: 'room/10/105/116' };
    assert.deepEqual(roomsIn(migratedFrom(annas('10/104/116'), undone)), [
      ['10/105/116', ANNA],
    ]);
  });
});
