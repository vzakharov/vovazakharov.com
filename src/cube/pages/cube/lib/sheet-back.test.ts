import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import { LATIN, strokes } from '@/cube/shared/lettering';
import { sheetKey } from '@/cube/entities/world';

import { rhymeOn, SHEET_RHYMES } from './sheet-back';

const SHEETS = Array.from({ length: 300 }, (_, beat) =>
  sheetKey({ room: '9/1/2', beat }),
);

describe('rhymeOn', () => {
  it('writes every rhyme about as often as any other', () => {
    for (const rhyme of SHEET_RHYMES) {
      const written = SHEETS.filter((sheet) => rhymeOn(sheet) === rhyme).length;
      assert.ok(written > 60 && written < 140, `${rhyme[0]} on ${written}`);
    }
  });

  it('has no row too long for a sheet, or that says nothing', () => {
    for (const text of SHEET_RHYMES.flat()) {
      const across = strokes(text, LATIN)
        .flat()
        .map(([x]) => x);
      assert.ok(across.length > 0, text);
      assert.ok(Math.max(...across) * 34 + 180 < JOTTED_ON.wide, text);
    }
  });
});
