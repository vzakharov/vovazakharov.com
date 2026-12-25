import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { CHIPS } from './hardware';
import { VIEWS } from './kit';
import {
  crowdedOn,
  designOf,
  machineOf,
  painted,
  sceneOf,
} from './machines.test-kit';
import type { Scene } from './scene';
import { paintBoot, pictureOf } from './show';

const namesOf = <T extends string>(table: Record<T, unknown>): T[] =>
  Object.keys(table).filter((name): name is T => name in table);

const coloursOn = (glass: Uint32Array): number => new Set(glass).size;

const PAGES: readonly Scene[] = [
  { show: 'title', prompt: 'PRESS BUTTON', seconds: 5.2 },
  { show: 'card', kin: 'HALF WAY TO NOWHERE', seconds: 1 },
  { show: 'scores', scores: [{ who: 'ABC', score: 120 }], seconds: 1 },
];

describe('a machine’s picture', () => {
  const crowd = crowdedOn(24, 18);
  const machine = machineOf(crowd);
  const scene = sceneOf(crowd);

  for (const chip of namesOf(CHIPS)) {
    it(`shows a game on ${chip} however it is looked at`, () => {
      for (const view of VIEWS) {
        const picture = pictureOf(machine, { chip, view });
        const glass = painted((into) => {
          picture.paint(scene, into);
        });
        assert.ok(coloursOn(glass) > 1, view);
      }
    });

    it(`shows its name, its card and its scores on ${chip}`, () => {
      const picture = pictureOf(machine, { chip });
      for (const page of PAGES) {
        const glass = painted((into) => {
          picture.paint(page, into);
        });
        assert.ok(coloursOn(glass) > 1, page.show);
      }
    });
  }

  it('shows a board of any size', () => {
    for (const [wide, tall] of [
      [12, 10],
      [32, 14],
      [9, 20],
    ] as const) {
      const design = crowdedOn(wide, tall);
      const shown = sceneOf(design);
      for (const view of VIEWS) {
        const picture = pictureOf(machineOf(design), { view });
        const glass = painted((into) => {
          picture.paint(shown, into);
        });
        assert.ok(coloursOn(glass) > 1, `${view} ${String(wide)}`);
      }
    }
  });

  it('is the same for the same scene, whatever was painted before it', () => {
    for (let number = 1; number <= 6; number += 1) {
      const design = designOf(number);
      const shown = sceneOf(design);
      const [once, again] = [0, 1].map((others) => {
        const picture = pictureOf(machineOf(design, number));
        for (const page of PAGES.slice(0, others * PAGES.length)) {
          painted((into) => {
            picture.paint(page, into);
          });
        }
        return painted((into) => {
          picture.paint(shown, into);
        });
      });
      assert.deepEqual(once, again, String(number));
    }
  });

  it('is another for another machine', () => {
    const glasses = Array.from({ length: 10 }, (_, number) =>
      painted((into) => {
        pictureOf(machineOf(crowd, number)).paint(scene, into);
      }).join(','),
    );
    assert.equal(new Set(glasses).size, glasses.length);
  });

  it('is painted on a glass of any size', () => {
    const picture = pictureOf(machine);
    const sign = painted(
      (into) => {
        picture.marquee(into);
      },
      200,
      60,
    );
    assert.ok(coloursOn(sign) > 3);
    const boot = painted(
      (into) => {
        paintBoot(
          { glyphs: null, rolls: rollsOf('1'), done: 0.7, seconds: 2 },
          into,
        );
      },
      64,
      48,
    );
    assert.ok(coloursOn(boot) > 3);
  });
});
