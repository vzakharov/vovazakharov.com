import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { databaseOver, entriesIn } from './migration.test-kit';

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

/** A drawing `by` pinned in the restroom of key `room`. */
const pinned = (room: string, by = ANNA) => ({
  about: 'drawing',
  room,
  receipt: { by, paid: 999, at: 5 },
  reserved: 999,
});

/** What the world has once drawings are moved, each of `drawings` having had its room's key for strokes. */
function movedFrom(...drawings: Array<ReturnType<typeof pinned>>) {
  const database = databaseOver('0011_moved-drawings', drawings, (old) => {
    const draw = old.prepare('INSERT INTO drawn VALUES (?, ?)');
    for (const { room } of drawings) draw.run(room, `"${room}"`);
  });
  const drawn = database.prepare('SELECT room, strokes FROM drawn').all();
  return {
    entries: entriesIn(database),
    drawn: new Map(drawn.map(({ room, strokes }) => [room, strokes])),
  };
}

describe('the migration of drawings pinned in the maze before', () => {
  it('moves one with its strokes and receipt, and tells that none hangs where it did', () => {
    const { entries, drawn } = movedFrom(pinned('22/48/21'));
    const thing = 'drawing/22/48/21';
    assert.deepEqual(entries, [
      { ...pinned('22/45/24'), seq: 2 },
      { about: 'undone', thing, seq: 3 },
    ]);
    assert.deepEqual(drawn, new Map([['22/45/24', '"22/48/21"']]));
  });

  it('leaves be one it does not name', () => {
    const own = pinned('22/1/1');
    const { entries, drawn } = movedFrom(own);
    assert.deepEqual(entries, [{ ...own, seq: 1 }]);
    assert.deepEqual(drawn, new Map([['22/1/1', '"22/1/1"']]));
  });

  it('leaves one be where another hangs in its new restroom', () => {
    const both = [pinned('22/48/21'), pinned('22/45/24', BORIS)] as const;
    const { entries, drawn } = movedFrom(...both);
    assert.deepEqual(
      entries,
      both.map((one, i) => ({ ...one, seq: i + 1 })),
    );
    assert.equal(drawn.get('22/45/24'), '"22/45/24"');
    assert.equal(drawn.size, 2);
  });
});
