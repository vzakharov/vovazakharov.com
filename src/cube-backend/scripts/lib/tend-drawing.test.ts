import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Drawing, Entry } from '@/cube/shared/backend-protocol';

import { tendingFor } from './tend-drawing';

const ROOM = '20/3/3';
const STROKES: Drawing = [{ kind: 'marker', ink: 0, points: [1, 2, 3, 4] }];
const ENTRIES: readonly Entry[] = [
  { seq: 4, about: 'find', room: ROOM },
  {
    seq: 5,
    about: 'drawing',
    room: ROOM,
    receipt: { by: 'm'.repeat(43), paid: 70, at: 6000 },
    reserved: 70,
  },
];
const NAMED = { room: ROOM, seq: 5 };

describe('tendingFor', () => {
  it('asks each thing of the drawing as its entry stands', () => {
    const asks = [
      ['retire', { fate: 'retired' }],
      ['hide', { fate: 'hidden' }],
      ['let-be', { fate: null }],
      ['undo-redraw', { strokes: null }],
    ] as const;
    for (const [ask, change] of asks) {
      // As GitHub hands over what nobody typed.
      const asked = { room: ROOM, ask, pinnedAt: '', strokes: '' };
      assert.deepEqual(tendingFor(ENTRIES, asked), { ...NAMED, ...change });
    }
  });

  it('redraws with the strokes it is given, and needs them', () => {
    const strokes = JSON.stringify(STROKES);
    const redraw = { room: ROOM, ask: 'redraw' };
    assert.deepEqual(tendingFor(ENTRIES, { ...redraw, strokes }), {
      ...NAMED,
      strokes: STROKES,
    });
    assert.throws(() => tendingFor(ENTRIES, redraw), /strokes/);
    assert.throws(() => tendingFor(ENTRIES, { ...redraw, strokes: '[{}]' }));
    const hide = { room: ROOM, ask: 'hide', strokes };
    assert.throws(() => tendingFor(ENTRIES, hide), /strokes/);
  });

  it('finds no drawing but the one pinned there then', () => {
    const hide = { room: ROOM, ask: 'hide' };
    assert.deepEqual(tendingFor(ENTRIES, { ...hide, pinnedAt: '6000' }), {
      ...NAMED,
      fate: 'hidden',
    });
    for (const pinnedAt of ['6001', 'then']) {
      assert.throws(() => tendingFor(ENTRIES, { ...hide, pinnedAt }), /6000/);
    }
    assert.throws(
      () => tendingFor(ENTRIES, { ...hide, room: '20/3/4' }),
      /No drawing hangs in 20\/3\/4/,
    );
  });

  it('does nothing it has no word for', () => {
    assert.throws(() => tendingFor(ENTRIES, { room: ROOM, ask: 'burn' }));
  });
});
