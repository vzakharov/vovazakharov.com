import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LEXICON } from '@/cube/features/voice/index.test-only';

import type { Awaited } from '../../night';
import { CALLED_BY_HER, isAddressed } from '../config/called';
import { HER_LINES, HER_WORDS, type Occasion } from '../config/phrases';
import { wording } from './wording';

const THINGS = Object.keys(CALLED_BY_HER).filter((name) => isAddressed(name));

/** What she waits for on each occasion. */
const WAITS_FOR: Record<Occasion, readonly Awaited[]> = {
  greets: THINGS,
  nags: THINGS,
  peers: THINGS,
  warns: THINGS,
  ticks_off: THINGS,
  passes: THINGS,
  looks_back: [...THINGS, 'somebody'],
  is_stood_up: ['somebody'],
  wants_morning: ['dawn'],
};

const wordsIn = (text: string): string[] =>
  text
    .replaceAll(/{\w+}|[!,.?]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

/** Numbers of `[0, 1)` one after another, the same ones from the same `seed`. */
function drawing(seed: number): () => number {
  let now = seed;
  return () => {
    now = (now * 48_271) % 2_147_483_647;
    return now / 2_147_483_647;
  };
}

describe('what Karen says', () => {
  it('is made of words written down with how they sound', () => {
    const all = [
      ...Object.values(CALLED_BY_HER).flatMap(({ name, jobs }) => [
        name,
        ...jobs,
      ]),
      ...Object.values(HER_WORDS).flat(),
      ...Object.values(HER_LINES).flat(),
    ];
    for (const word of all.flatMap((text) => wordsIn(text))) {
      assert.ok(Object.hasOwn(LEXICON, word), word);
    }
  });

  it('has something for every slot, of whatever keeps her waiting', () => {
    const said = [
      ...(['greets', 'nags', 'peers', 'warns', 'ticks_off'] as const),
      ...(['looks_back', 'is_stood_up', 'wants_morning', 'passes'] as const),
    ].flatMap((on) =>
      WAITS_FOR[on].flatMap((awaits) => {
        const [says, draw] = [wording(), drawing(7)];
        return Array.from({ length: 40 }, () => says(on, awaits, draw));
      }),
    );
    for (const text of said) {
      assert.match(text, /^[A-Z][^{}]*[.?]$/, text);
      assert.doesNotMatch(text, /[.?] [a-z]/, text);
    }
  });

  it('is the same for the same draws, and another thing for others', () => {
    const said = (seed: number): string[] => {
      const [says, draw] = [wording(), drawing(seed)];
      return Array.from({ length: 12 }, () => says('nags', 'wall', draw));
    };
    assert.deepEqual(said(3), said(3));
    const all = Array.from({ length: 30 }, (_, seed) => said(seed + 1)).flat();
    assert.ok(new Set(all).size > 120, String(new Set(all).size));
  });

  it('does not say a thing again right after', () => {
    const [says, draw] = [wording(), drawing(11)];
    let before = '';
    for (let nth = 0; nth < 200; nth += 1) {
      const text = says('warns', 'sinks', draw);
      assert.notEqual(text, before);
      before = text;
    }
  });

  it('talks to things, and never names one to somebody or the sun', () => {
    assert.ok(isAddressed('wall') && isAddressed('door'));
    assert.ok(!isAddressed('somebody') && !isAddressed('dawn'));
    assert.throws(() => {
      const says = wording();
      for (let nth = 0; nth < 20; nth += 1) says('nags', 'dawn', drawing(5));
    }, /No talking to dawn/);
  });
});
