import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOBODYS_ID } from '@/cube/shared/backend-protocol';
import type { Creature } from '@/cube/features/happenings';

import { adoptingIn, wallsOf } from './adopt-drawings';

/** What may have become of a drawing since it was pinned. */
type Since = { from?: string; redrawn?: number; fate?: 'hidden' };

const drawing = (seq: number, room: string, at: number, since: Since = {}) => ({
  seq,
  about: 'drawing',
  room,
  receipt: { by: NOBODYS_ID, paid: 0, at },
  reserved: 0,
  ...since,
});
const creature = (
  name: string,
  hangsIn: string,
  restroom: string,
  pinnedAt: number,
): Creature => ({ name, hangsIn, restroom, pinnedAt, whatItIs: 'Somebody.' });

/** What `preview` has to do to hang `creatures`, by the names of theirs, `ledgers` being those of the worlds. */
function adopting(
  creatures: readonly Creature[],
  ledgers: Record<string, readonly object[]>,
) {
  const { copying, dropping, missing } = adoptingIn(
    'preview',
    creatures,
    (world) => wallsOf(ledgers[world] ?? []),
  );
  return {
    copying: copying.map(({ creature: { name }, seq }) => [name, seq]),
    dropping: dropping.map(({ room }) => room),
    missing: missing.map(({ creature: { name } }) => name),
  };
}

const NOTHING = { copying: [], dropping: [], missing: [] };
const ABROAD = creature('abroad', 'live', '20/3/3', 100);
const LIVE = [drawing(7, '20/3/3', 100)];

describe('what a preview has to do to hang its creatures’ drawings', () => {
  it('is to copy those made in another world, and none made in its own', () => {
    const home = creature('home', 'preview', '20/9/9', 50);
    const preview = [drawing(3, '20/9/9', 50)];
    assert.deepEqual(adopting([home, ABROAD], { live: LIVE, preview }), {
      ...NOTHING,
      copying: [['abroad', null]],
    });
  });

  it('is nothing where the very drawing hangs already, hidden there since or not', () => {
    const preview = [drawing(9, '20/3/3', 100, { from: 'live' })];
    assert.deepEqual(adopting([ABROAD], { live: LIVE, preview }), NOTHING);
    const live = [drawing(8, '20/3/3', 100, { fate: 'hidden' })];
    assert.deepEqual(adopting([ABROAD], { live, preview }), NOTHING);
  });

  it('is to replace a copy redrawn since, or of what hung there before', () => {
    const live = [drawing(8, '20/3/3', 100, { redrawn: 150 })];
    for (const at of [100, 90]) {
      const preview = [drawing(9, '20/3/3', at, { from: 'live' })];
      assert.deepEqual(adopting([ABROAD], { live, preview }), {
        ...NOTHING,
        copying: [['abroad', 9]],
      });
    }
  });

  it('is to take down a copy nothing here climbs out of, and no player’s drawing', () => {
    const preview = [
      drawing(9, '20/3/3', 100, { from: 'live' }),
      drawing(10, '20/5/5', 100),
    ];
    assert.deepEqual(adopting([], { live: LIVE, preview }), {
      ...NOTHING,
      dropping: ['20/3/3'],
    });
  });

  it('is nothing for a creature whose restroom is taken here, or whose drawing is gone or hidden', () => {
    const gone = { live: [drawing(8, '20/3/3', 101)] };
    const hidden = { live: [drawing(8, '20/3/3', 100, { fate: 'hidden' })] };
    const taken = { live: LIVE, preview: [drawing(2, '20/3/3', 60)] };
    const sold = { live: LIVE, preview: [{ about: 'room', room: '20/3/3' }] };
    for (const ledgers of [gone, hidden, taken, sold])
      assert.deepEqual(adopting([ABROAD], ledgers), {
        ...NOTHING,
        missing: ['abroad'],
      });
  });

  it('leaves a restroom two creatures share to the one made first', () => {
    const second = creature('second', 'preview3', '20/3/3', 70);
    const preview3 = [drawing(4, '20/3/3', 70)];
    assert.deepEqual(adopting([ABROAD, second], { live: LIVE, preview3 }), {
      ...NOTHING,
      copying: [['abroad', null]],
      missing: ['second'],
    });
  });
});

it('the walls of a world are read past entries of kinds unknown here', () => {
  const { hung } = wallsOf([{ about: 'weather', seq: 1 }, ...LIVE]);
  assert.deepEqual(hung, LIVE);
});
