import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migratedOver } from './migration.test-kit';

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);
const SHEET = { room: '9/1/2', beat: 7 };

describe('the migration of haunted sheets', () => {
  const pocket = { about: 'player', balance: 70, matchboxes: [] };
  const anna = { ...pocket, player: ANNA };
  const boris = { ...pocket, player: BORIS };

  it('names the sheets picked up and the one a player holds, and leaves the rest be', () => {
    const receipt = { by: ANNA, paid: 49, at: 5 };
    const picked = { ...SHEET, receipt };
    const pen = { about: 'pen', room: '9/1/2', receipt };
    const entries = migratedOver('0007_haunted', [
      { about: 'sheet', ...picked },
      pen,
      { ...anna, sheet: SHEET },
      boris,
      { about: 'undone', thing: 'sheet/9/4/4' },
    ]);
    assert.deepEqual(entries, [
      { about: 'haunted-sheet', ...picked, seq: 1 },
      { ...pen, seq: 2 },
      { ...anna, hauntedSheets: [SHEET], seq: 3 },
      { ...boris, seq: 4 },
      { about: 'undone', thing: 'haunted-sheet/9/4/4', seq: 5 },
    ]);
  });

  it('has the one a player holds be the first of any number', () => {
    const entries = migratedOver('0008_many-sheets', [
      { ...anna, hauntedSheet: SHEET },
      boris,
    ]);
    assert.deepEqual(entries, [
      { ...anna, hauntedSheets: [SHEET], seq: 1 },
      { ...boris, seq: 2 },
    ]);
  });
});
