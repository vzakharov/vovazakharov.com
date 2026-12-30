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

/** Restrooms the migrations name: of the first maze, of the one after, and of the present law. */
const [FIRST, SECOND, THIRD] = ['22/48/21', '22/45/24', '22/36/25'] as const;

/** What the world has once drawings are moved by the migration `before` and all after it, each of `drawings` having had its room's key for strokes. */
function movedFrom(
  before: string,
  ...drawings: Array<ReturnType<typeof pinned>>
) {
  const database = databaseOver(before, drawings, (old) => {
    const draw = old.prepare('INSERT INTO drawn (room, strokes) VALUES (?, ?)');
    for (const { room } of drawings) draw.run(room, `"${room}"`);
  });
  const drawn = database.prepare('SELECT room, strokes FROM drawn').all();
  return {
    entries: entriesIn(database),
    drawn: new Map(drawn.map(({ room, strokes }) => [room, strokes])),
  };
}

const LAST = '0013_moved-drawings-again';

describe('the migrations of drawings whose restroom has moved', () => {
  it('move one with its strokes and receipt, and tell that none hangs where it did', () => {
    const { entries, drawn } = movedFrom(LAST, pinned(SECOND));
    assert.deepEqual(entries, [
      { ...pinned(THIRD), seq: 2 },
      { about: 'undone', thing: `drawing/${SECOND}`, seq: 3 },
    ]);
    assert.deepEqual(drawn, new Map([[THIRD, `"${SECOND}"`]]));
  });

  it('bring one of the first maze to its restroom of today', () => {
    const { entries, drawn } = movedFrom('0011_moved-drawings', pinned(FIRST));
    assert.deepEqual(entries, [
      { about: 'undone', thing: `drawing/${FIRST}`, seq: 3 },
      { ...pinned(THIRD), seq: 4 },
      { about: 'undone', thing: `drawing/${SECOND}`, seq: 5 },
    ]);
    assert.deepEqual(drawn, new Map([[THIRD, `"${FIRST}"`]]));
  });

  it('leave be one they do not name', () => {
    const own = pinned('22/1/1');
    const { entries, drawn } = movedFrom(LAST, own);
    assert.deepEqual(entries, [{ ...own, seq: 1 }]);
    assert.deepEqual(drawn, new Map([['22/1/1', '"22/1/1"']]));
  });

  it('leave one be where another hangs in its new restroom', () => {
    const both = [pinned(SECOND), pinned(THIRD, BORIS)] as const;
    const { entries, drawn } = movedFrom(LAST, ...both);
    assert.deepEqual(
      entries,
      both.map((one, i) => ({ ...one, seq: i + 1 })),
    );
    assert.equal(drawn.get(THIRD), `"${THIRD}"`);
    assert.equal(drawn.size, 2);
  });
});
