import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import {
  type Drawing,
  type Entry,
  NOBODYS_ID,
  PIN_LICENCE,
  shownId,
} from '@/cube/shared/backend-protocol';

import { tendingFor } from './tend-drawing';

const [ANNA, BORIS] = ['a'.repeat(43), 'b'.repeat(43)];
const playerOf = (player: string): Entry => ({
  seq: 1,
  about: 'player',
  player,
  balance: 400,
  matchboxes: [],
});

const ROOM = '20/3/3';
const STROKES: Drawing = [{ kind: 'marker', ink: 0, points: [1, 2, 3, 4] }];
const HUNG = {
  seq: 5,
  about: 'drawing',
  room: ROOM,
  receipt: { by: 'm'.repeat(43), paid: 70, at: 6000 },
  reserved: 70,
} as const;
const ENTRIES: readonly Entry[] = [{ seq: 4, about: 'find', room: ROOM }, HUNG];
const LICENSED = { ...HUNG, licence: PIN_LICENCE } as const;
const NAMED = { room: ROOM, seq: 5 };

describe('tendingFor', () => {
  it('asks each thing of the drawing as its entry stands', () => {
    const asks = [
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

  it('signs it by a player of either world, or by nobody', () => {
    const sign = { room: ROOM, ask: 'sign' };
    const there = { entries: [playerOf(BORIS)], shown: null };
    const here = [...ENTRIES, playerOf(ANNA)];
    for (const id of [ANNA, BORIS])
      assert.deepEqual(tendingFor(here, { ...sign, by: shownId(id) }, there), {
        ...NAMED,
        by: id,
      });
    assert.deepEqual(tendingFor(here, { ...sign, by: 'nobody' }), {
      ...NAMED,
      by: NOBODYS_ID,
    });
    assert.throws(() => tendingFor(here, { ...sign, by: BORIS }), /signed in/);
    assert.throws(() => tendingFor(here, sign), /No player/);
    const hide = { room: ROOM, ask: 'hide', by: ANNA };
    assert.throws(() => tendingFor(here, hide), /“hide”/);
  });

  it('brings what another world shows there, as its player’s or as another’s', () => {
    const bring = { room: ROOM, ask: 'bring' };
    const there = { entries: [playerOf(ANNA), LICENSED], shown: STROKES };
    const brought = {
      ...pick(LICENSED.receipt, 'by', 'at'),
      licence: PIN_LICENCE,
      strokes: STROKES,
    };
    assert.deepEqual(tendingFor([], bring, there), { room: ROOM, brought });
    assert.deepEqual(tendingFor([], { ...bring, by: ANNA }, there), {
      room: ROOM,
      brought: { ...brought, by: ANNA },
    });
    const then = { ...bring, pinnedAt: '6001' };
    assert.throws(() => tendingFor([], then, there), /6000/);
    assert.throws(() => tendingFor([], bring), /No world/);
  });

  it('brings nothing pinned with no licence, or nobody’s', () => {
    const bring = { room: ROOM, ask: 'bring' };
    const shown = STROKES;
    assert.throws(
      () => tendingFor([], bring, { entries: ENTRIES, shown }),
      /no licence/,
    );
    const receipt = { ...LICENSED.receipt, by: NOBODYS_ID };
    const entries = [{ ...LICENSED, receipt }];
    assert.throws(() => tendingFor([], bring, { entries, shown }), /by whom/);
  });

  it('does nothing it has no word for', () => {
    assert.throws(() => tendingFor(ENTRIES, { room: ROOM, ask: 'burn' }));
  });
});
