import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CREATURES } from '@/cube/features/happenings';

import { databaseOver, entriesIn } from './migration.test-kit';

const ANNA = 'A'.repeat(43);

/** A drawing pinned in the restroom of key `room`, `at` a moment. */
const pinned = (room: string, at: number) => ({
  about: 'drawing',
  room,
  receipt: { by: ANNA, paid: 999, at },
  reserved: 999,
});

/** What the world has left of `drawings`, each of which had strokes. */
function leftOf(...drawings: Array<ReturnType<typeof pinned>>) {
  const database = databaseOver('0014_rehung-creatures', drawings, (old) => {
    const draw = old.prepare('INSERT INTO drawn (room, strokes) VALUES (?, ?)');
    for (const { room } of drawings) draw.run(room, '[]');
  });
  const drawn = database.prepare('SELECT room FROM drawn').all();
  return {
    entries: entriesIn(database),
    drawn: drawn.map(({ room }) => room),
  };
}

describe('the migration that rehangs the first creatures', () => {
  it('takes their drawings down wherever they hang, strokes and all', () => {
    const drawings = CREATURES.slice(0, 3).map(({ pinnedAt }, nth) =>
      pinned(`22/1/${String(nth + 1)}`, pinnedAt),
    );
    const { entries, drawn } = leftOf(...drawings);
    assert.deepEqual(
      entries.map((entry) => entry.about === 'undone' && entry.thing),
      drawings.map(({ room }) => `drawing/${room}`),
    );
    assert.deepEqual(drawn, []);
  });

  it('leaves any other be, though it hangs where one of them did', () => {
    const own = pinned('22/36/25', 5);
    assert.deepEqual(leftOf(own), {
      entries: [{ ...own, seq: 1 }],
      drawn: ['22/36/25'],
    });
  });
});
