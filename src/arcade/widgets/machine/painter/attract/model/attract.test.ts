import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import type { Scene } from '@/arcade/features/picture';

import type { Scored } from '../../../asks';
import { type Held, holdingOf } from '../../../holding';
import { attracting } from './attract';

/** The tables that a machine nobody has judged shows in its first minute, one for each half second of them. */
function tablesOf(scored: Scored) {
  const holding = holdingOf('hunt by shoot as rail in open #3');
  assert.ok('game' in holding);
  const scenes: Scene[] = [];
  const picture: Held['picture'] = {
    ...holding.picture,
    paint: (scene) => {
      scenes.push(scene);
    },
  };
  const held = { ...holding, picture, verdict: null, verdicts: new Map() };
  const { paint } = attracting(held);
  for (let ms = 0; ms < 60_000; ms += 500) {
    paint({ sinceTitleMs: ms }, scored, blankGlass());
  }
  return scenes.flatMap((scene) =>
    scene.show === 'scores' ? [scene.scores] : [],
  );
}

describe('the scores a machine shows by itself', () => {
  const recorded = [
    { who: 'mey-buzbof', score: 2000 },
    { who: 'viv-daxsuw', score: 310 },
  ];

  it('are those put on it, and nothing where nobody has', () => {
    const none = tablesOf({ recorded: [], best: null });
    assert.ok(none.length > 0);
    assert.ok(none.every((rows) => rows.length === 0));
    const some = tablesOf({ recorded, best: null });
    assert.equal(some.length, none.length);
    assert.deepEqual(some[0], recorded);
  });

  it('have the best of whoever looks among them, where that is anything', () => {
    const [first] = tablesOf({ recorded, best: 1240 });
    assert.deepEqual(first?.[1], { who: 'YOU', score: 1240 });
    assert.deepEqual(tablesOf({ recorded, best: 0 })[0], recorded);
  });
});
