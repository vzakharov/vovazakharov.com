import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ANYWHERE, THEMES } from './read-theme';

/** What a cheap ROM has letters for. */
const DRAWABLE = /^[\d !%&',./:?A-Z-]+$/;

const LONGEST = 19;

for (const theme of THEMES) {
  describe(theme.at, () => {
    const names = new Set(theme.nouns.map(({ one }) => one));

    it('names no one twice, and nobody at too great a length', () => {
      assert.equal(names.size, theme.nouns.length);
      const all = [...theme.nouns, ...theme.turnings.map(({ now }) => now)];
      for (const { one, many } of all) {
        assert.match(one, DRAWABLE);
        assert.ok(one.length <= LONGEST, one);
        assert.ok(many.length <= LONGEST + 2, many);
      }
    });

    it('has only its own people in its quarrels', () => {
      const party = [
        ...theme.turnings.flatMap(({ by, against }) => [...by, ...against]),
        ...theme.feuds.flatMap(({ doer, whom }) => [doer, ...whom]),
      ];
      for (const one of party) assert.ok(names.has(one), one);
    });

    it('has somebody to be, to fear, to want and somewhere to go', () => {
      const traits = new Set(theme.nouns.flatMap((entry) => [...entry.traits]));
      for (const trait of ['hero', 'bad', 'loot', 'goal'] as const) {
        assert.ok(traits.has(trait), trait);
      }
    });
  });
}

describe('what turns up anywhere', () => {
  it('has a part for whatever a theme may lack', () => {
    const traits = new Set(ANYWHERE.flatMap((entry) => [...entry.traits]));
    for (const part of ['wall', 'shot', 'laid', 'trace', 'copies'] as const) {
      assert.ok(traits.has(part), part);
    }
  });
});
