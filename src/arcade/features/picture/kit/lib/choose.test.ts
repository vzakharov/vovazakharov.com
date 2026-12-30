import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import {
  bodyOf,
  type Control,
  type Design,
  stockOf,
} from '@/arcade/entities/game';

import { CHIP_NAMES, crowdedOn } from '../../machine/index.test-only';
import { chosen, type Vantage } from './choose';

const OPEN = crowdedOn(24, 15);
/** The same, played against somebody who sends a ball back. */
const MATCH: Design = {
  ...OPEN,
  kinds: [
    ...OPEN.kinds,
    bodyOf({
      role: 'foe',
      stock: stockOf(1),
      drive: { do: 'rally', whom: 1, errs: 1 },
    }),
  ],
};

/** Every view that so many machines' dice come to for `design`, steered each way there is a view for. */
const viewsFor = (design: Design): Set<Vantage> =>
  new Set(
    (['float', 'ship', 'rail'] satisfies Control[]).flatMap((control) =>
      Array.from(
        { length: 200 },
        (_, number) =>
          chosen({ ...design, control }, rollsOf(String(number)), {}).view,
      ),
    ),
  );

describe('the view a machine has of its board', () => {
  it('is of a part of it where the player alone is to be watched', () => {
    const views = viewsFor(OPEN);
    for (const view of ['near', 'chase', 'cockpit'] as const) {
      assert.ok(views.has(view), view);
    }
  });

  it('is of all of it where there is somebody at the other end', () => {
    const views = viewsFor(MATCH);
    assert.deepEqual([...views].toSorted(), [
      'above',
      'floor',
      'raised',
      'tunnel',
    ]);
  });

  for (const [what, wide, tall] of [
    ['larger than a glass', 48, 36],
    ['long and thin', 64, 12],
  ] as const) {
    it(`is of a part of a board ${what}, whatever hardware is asked for`, () => {
      const design = crowdedOn(wide, tall);
      assert.deepEqual([...viewsFor(design)].toSorted(), [
        'chase',
        'cockpit',
        'near',
      ]);
      for (const chip of CHIP_NAMES) {
        const { view } = chosen(design, rollsOf('1'), { chip });
        assert.notEqual(view, 'above', chip);
      }
    });
  }
});
