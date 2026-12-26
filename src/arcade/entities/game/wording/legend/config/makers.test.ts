import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FIRST_HALVES, SECOND_HALVES } from './makers';

/** Firms there are or were, in the trade or near enough to it. */
const FIRMS = new Set([
  'AKAI',
  'ATARI',
  'CAPCOM',
  'DAITEK',
  'GENTEK',
  'HANAFUDA',
  'HOKUDEN',
  'IREM',
  'JALECO',
  'KONAMI',
  'MARUWA',
  'NAMCO',
  'NICHIBUTSU',
  'NINTENDO',
  'OKIDEN',
  'SEGA',
  'SIGMA',
  'TAITO',
  'TECMO',
  'TEHKAN',
  'TOAPLAN',
  'YAMAHA',
  'YAMADEN',
]);

describe('makers', () => {
  it('are nobody there is', () => {
    const made = FIRST_HALVES.flatMap((first) =>
      SECOND_HALVES.map((second) => `${first}${second}`),
    );
    assert.deepEqual(
      made.filter((maker) => FIRMS.has(maker)),
      [],
    );
  });
});
