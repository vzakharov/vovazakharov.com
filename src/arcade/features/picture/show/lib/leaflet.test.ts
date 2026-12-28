import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';

import { designOf, machineOf } from '../../machine/index.test-only';
import { PAGE_STANDS } from '../../screens';
import { leafletOf } from './leaflet';
import { pictureOf } from './picture';

/** A leaflet of cards of so many pages, and the page of all that it shows at a time. */
function leafing(...pages: number[]) {
  let shown = -1;
  const pictures = pages.map((cardPages) => ({
    ...pictureOf(machineOf(designOf(1), 1)),
    cardPages,
    paint: (scene: Parameters<ReturnType<typeof pictureOf>['paint']>[0]) => {
      assert.ok(scene.show === 'card' && scene.among !== undefined);
      const { before, altogether } = scene.among;
      const own = Math.floor(scene.seconds / PAGE_STANDS);
      assert.ok(own < cardPages);
      assert.equal(
        altogether,
        pages.reduce((sum, many) => sum + many),
      );
      shown = before + own;
    },
  }));
  const { paint, hear } = leafletOf(pictures);
  const glass = blankGlass(4, 3);
  return {
    hear,
    pageAt: (seconds: number): number => {
      paint(glass, '', seconds);
      return shown;
    },
  };
}

describe('a leaflet', () => {
  it('has the pages of every card come by turns, and then the first again', () => {
    const { pageAt } = leafing(2, 1, 3);
    const seen = Array.from({ length: 8 }, (_, nth) =>
      pageAt((nth + 0.5) * PAGE_STANDS),
    );
    assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 0, 1]);
  });

  it('turns on or back at a new press, for whoever does not wait', () => {
    const { pageAt, hear } = leafing(1, 2);
    // Held since the coin, it turns nothing.
    hear(PAD.right, 1);
    assert.equal(pageAt(1), 0);
    for (const [press, page] of [
      [PAD.right, 1],
      [PAD.down, 2],
      [PAD.right, 0],
      [PAD.left, 2],
      [PAD.up, 1],
      [PAD.button, 1],
    ] as const) {
      hear(0, 1);
      hear(press, 1);
      hear(press, 1.1);
      assert.equal(pageAt(1.1), page);
    }
    // A page turned to stands as long as any.
    assert.equal(pageAt(1 + PAGE_STANDS - 0.1), 1);
    assert.equal(pageAt(1 + PAGE_STANDS + 0.1), 2);
  });
});
