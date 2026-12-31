import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAX_SHEET_SIDE, SHEET_MARGIN, sheetFor } from './sheet.ts';

describe('sheetFor', () => {
  it('prints a board that fits at its own size, a margin around it', () => {
    assert.deepEqual(sheetFor({ width: 1000.2, height: 500 }), {
      width: 1001 + 2 * SHEET_MARGIN,
      height: 500 + 2 * SHEET_MARGIN,
      zoom: 1,
    });
  });

  it('scales a board too long for a page to the longest one allowed', () => {
    const { width, height, zoom } = sheetFor({ width: 10_000, height: 40_000 });
    assert.equal(height, MAX_SHEET_SIDE);
    assert.ok(zoom < 0.5);
    assert.equal(width, Math.ceil(10_000 * zoom) + 2 * SHEET_MARGIN);
  });

  it('gives an empty board a sheet', () => {
    assert.equal(sheetFor({ width: 0, height: 0 }).zoom, 1);
  });
});
