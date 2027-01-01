import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decodeMarks } from '@/board/features/filing/index.no-browser';

import { leftoverMarks } from './leftover-marks.ts';

/** A zone file of `id@day` items, a trailing `!` marking one as new. */
const board = (...items: string[]) =>
  decodeMarks(
    `items:\n${items
      .map((item) => {
        const [id, day] = item.replace('!', '').split('@');
        const fresh = item.endsWith('!') ? '\n    fresh: true' : '';
        return `  - id: ${id}\n    type: sticky\n    updated: [2026-12-${day}T00:00:00.000Z, agent:cube]\n    box: [0, 0, 244, blue]\n    text: t${fresh}`;
      })
      .join('\n')}\n`,
  );

describe('leftoverMarks', () => {
  it('names the marks a branch left beside its own', () => {
    assert.deepEqual(
      leftoverMarks(
        board('a@01!', 'b@01!', 'c@01'),
        board('a@01!', 'b@01', 'c@01', 'd@02!'),
      ),
      ['a'],
    );
  });

  it("counts a card the branch rewrote as the branch's own", () => {
    assert.deepEqual(
      leftoverMarks(board('a@01!'), board('a@02!', 'd@02!')),
      [],
    );
  });

  it('leaves the news alone on a branch that marks nothing', () => {
    assert.deepEqual(leftoverMarks(board('a@01!'), board('a@01!', 'b@02')), []);
  });

  it('passes a board the base does not have', () => {
    assert.deepEqual(leftoverMarks([], board('a@01!')), []);
  });
});
