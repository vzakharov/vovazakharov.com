import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blankGlass, type Glass } from '@/arcade/shared/glass';
import { begin, gameOf } from '@/arcade/entities/game';

import { wordsOf } from '../../hardware';
import { CHIP_NAMES, designOf, machineOf } from '../../machine/index.test-only';
import { passing } from './passing';
import { pictureOf } from './picture';

const [WIDE, TALL] = [320, 240];

function stillOf(number: number, chip: (typeof CHIP_NAMES)[number]) {
  const design = designOf(number);
  const game = gameOf(design);
  return {
    picture: pictureOf(machineOf(design, number), { chip }),
    scene: {
      show: 'game',
      game,
      world: begin(game, design.seed),
      since: 1,
      seconds: 0,
      marks: [],
      over: null,
    },
  } as const;
}

const painted = (paint: (glass: Glass) => void): Uint32Array => {
  const glass = blankGlass(WIDE, TALL);
  paint(glass);
  return wordsOf(glass);
};

/** The share of dots two glasses have alike. */
const likeness = (one: Uint32Array, other: Uint32Array): number =>
  one.filter((word, at) => word === other[at]).length / one.length;

describe('a way through a door', () => {
  for (const chip of CHIP_NAMES) {
    it(`goes from the one board, whole, to the other on ${chip}`, () => {
      const [outside, inside] = [stillOf(1, chip), stillOf(2, chip)];
      const pass = passing({ outside, inside, door: { x: 4, y: 4 } });
      const at = (gone: number) =>
        painted((glass) => {
          pass(glass, gone);
        });
      const whole = ({ picture, scene }: typeof outside) =>
        painted((glass) => {
          picture.paint(scene, glass);
        });
      const [first, last] = [whole(outside), whole(inside)];
      assert.deepEqual(at(0), first);
      assert.deepEqual(at(1), last);
      // It does not jump at either end.
      assert.ok(likeness(at(0.01), first) > likeness(first, last));
      assert.ok(likeness(at(0.99), last) > likeness(first, last));
    });
  }

  it('is wherever on the glass the door is seen, all of it on the glass', () => {
    const { picture, scene } = stillOf(1, 'home');
    const { wide, tall } = scene.game;
    for (const door of [
      { x: 0, y: 0 },
      { x: wide, y: tall },
      { x: wide / 2, y: tall / 2 },
    ]) {
      const { x, y, filling } = picture.partAt(scene, door);
      assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
      assert.ok(filling > 0 && filling < 1);
    }
  });
});
