import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { jottedOn, jottedText } from './jotted';

const SHEET = '3/12/7@481';
const DRAWN: Drawing = [
  { kind: 'ballpoint', ink: 0x1f_29_6f, points: [10, 20, 30, 40] },
  { kind: 'ballpoint', ink: 0xb0_28_30, points: [700, 1000] },
];

it('has on a sheet what was drawn on it', () => {
  assert.deepEqual(jottedOn(SHEET, jottedText(SHEET, DRAWN)), DRAWN);
});

it('has a stroke that names no pen drawn with a ballpoint', () => {
  const text = jottedText(SHEET, DRAWN).replaceAll('"kind":"ballpoint",', '');
  assert.ok(!text.includes('kind'));
  assert.deepEqual(jottedOn(SHEET, text), DRAWN);
});

it('has nothing on another sheet, or on one never drawn on', () => {
  assert.deepEqual(jottedOn('3/12/8@481', jottedText(SHEET, DRAWN)), []);
  assert.deepEqual(jottedOn(SHEET, null), []);
});

it('has nothing on a sheet whose drawing is not one', () => {
  for (const text of [
    '',
    '{',
    'null',
    '[]',
    jottedText(SHEET, [{ kind: 'ballpoint', ink: 0, points: [10] }]),
    jottedText(SHEET, [{ kind: 'ballpoint', ink: 0, points: [701, 0] }]),
    jottedText(SHEET, [
      { kind: 'ballpoint', ink: 0x1_00_00_00, points: [1, 2] },
    ]),
  ]) {
    assert.deepEqual(jottedOn(SHEET, text), [], text);
  }
});
