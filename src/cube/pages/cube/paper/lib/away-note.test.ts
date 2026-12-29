import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STROKES } from '@/cube/shared/backend-protocol';

import { awayNote } from './away-note';

const NOTES = Array.from({ length: 200 }, (_, nth) =>
  awayNote(`20/3/3/${String(nth)}`),
);

describe('the note a drawing leaves', () => {
  it('is a drawing a sheet has room for, whatever it says and however it slopes', () => {
    for (const note of NOTES) assert.deepEqual(STROKES.parse(note), note);
  });

  it('is its own, and the same one whenever it is read', () => {
    assert.deepEqual(awayNote('20/3/3/7'), NOTES[7]);
    const others = new Set(NOTES.map((note) => JSON.stringify(note)));
    assert.equal(others.size, NOTES.length);
  });
});
