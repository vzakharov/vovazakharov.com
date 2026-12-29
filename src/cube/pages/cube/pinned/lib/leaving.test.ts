import assert from 'node:assert/strict';
import test from 'node:test';

import { leavingAt, stillOn } from './leaving';

const DRAWING = [
  { kind: 'pencil' as const, ink: 0, points: [0, 0, 10, 0, 20, 0, 30, 0] },
  { kind: 'pencil' as const, ink: 0, points: [0, 9, 10, 9, 20, 9, 30, 9] },
];

await test('a sheet is whole as its creature starts out, and blank once it is out', () => {
  const { shown } = leavingAt({ offPaper: 0 });
  assert.ok(shown !== null);
  assert.deepEqual(stillOn(DRAWING, shown), DRAWING);
  assert.deepEqual(leavingAt({ offPaper: 1 }), { frames: [], shown: null });
});

await test('the frames to come next either way are painted with the one shown', () => {
  for (const out of [0.1, 0.5, 0.9]) {
    const { frames, shown } = leavingAt({ offPaper: out });
    assert.ok(shown !== null && frames[0] === shown && frames.length === 3);
  }
});
