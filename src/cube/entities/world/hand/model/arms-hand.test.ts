import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cross3 as cross,
  dot3 as dot,
  scaled as times,
  type Vec3,
} from '@/gpu/shared/view';

import { minus, plus, type Quad } from '../../room';
import { armsHand, armsPinch } from './arms-hand';
import type { WhichHand } from './grip';
import { CM } from './hand';
import { NAIL } from './hand-shape';

const ROOM = { n: 7, x: 5n, y: 5n };
const AT: Vec3 = [0.5, 0.17, 0.5];
const DOWN: Vec3 = [0, -1, 0];

/** `side`'s hand of a body facing east, whose right is south, its arm hanging. */
const hanging = (side: WhichHand, scale = 1): Quad[] =>
  armsHand(AT, DOWN, [0, 0, side === 'right' ? -1 : 1], side, scale, ROOM);

const cornersOf = (quads: readonly Quad[]): Vec3[] =>
  quads.flatMap(({ corners }) => corners);

const skinOf = (quads: readonly Quad[]): Vec3[] =>
  cornersOf(quads.filter(({ surface }) => surface === 'skin'));

describe('armsPinch', () => {
  it('is between the thumb and the forefinger of the hand that pinches, whosever and however small', () => {
    for (const side of ['left', 'right'] as const) {
      for (const scale of [1, 0.5]) {
        const end = [AT, [0.6, 0.8, 0], [0, 0, 1], side, scale] as const;
        const { centred, lengthwise, faceward } = armsPinch(...end);
        const near = (toward: number) => {
          const pad = plus(centred, times(faceward, toward * CM * scale));
          const skin = skinOf(armsHand(...end, ROOM, 'pinching'));
          return Math.min(...skin.map((at) => Math.hypot(...minus(at, pad))));
        };
        for (const toward of [1, -1])
          assert.ok(near(toward) < 1.5 * CM * scale, `${side} ${toward}`);
        assert.ok(Math.abs(dot(lengthwise, faceward)) < 1e-9);
      }
    }
  });
});

describe('armsHand', () => {
  for (const side of ['left', 'right'] as const) {
    const quads = hanging(side);
    const inward = side === 'right' ? -1 : 1;

    it(`has the ${side} thumb ahead and the fingers curled towards the thigh`, () => {
      const skin = skinOf(quads);
      const foremost = Math.max(...skin.map(([x]) => x - AT[0]));
      const hindmost = Math.max(...skin.map(([x]) => AT[0] - x));
      assert.ok(foremost > hindmost + 2 * CM);
      const lowest = skin.toSorted((a, b) => a[1] - b[1]).slice(0, 8);
      assert.ok(lowest.every((at) => (at[2] - AT[2]) * inward > CM));
    });

    it(`has the ${side} nails on the back of the hand`, () => {
      const nails = quads.filter(({ paint }) => paint === NAIL.paint);
      // The thumb's, the last, faces ahead rather than out.
      const fingers = nails.slice(0, -2);
      assert.ok(fingers.length > 0);
      assert.ok(fingers.every(({ normal }) => normal[2] * inward < 0));
    });

    it(`winds every face of the ${side} one the way it faces`, () => {
      for (const { corners, normal, room } of quads) {
        const [a, b, c, d] = corners;
        assert.ok(dot(cross(minus(c, a), minus(d, b)), normal) >= 0);
        assert.equal(room, ROOM);
      }
    });
  }

  it('starts its cuff inside the arm and shows no skin before the arm’s end', () => {
    const quads = hanging('left');
    const top = Math.max(...cornersOf(quads).map(([, y]) => y));
    assert.ok(top > AT[1] + CM);
    assert.ok(Math.max(...skinOf(quads).map(([, y]) => y)) < AT[1]);
  });

  it('is as long as its body’s scale has it', () => {
    const long = (scale: number) =>
      AT[1] - Math.min(...cornersOf(hanging('left', scale)).map(([, y]) => y));
    assert.ok(Math.abs(long(0.5) - long(1) / 2) < 1e-12);
    assert.ok(long(1) > 22 * CM && long(1) < 28 * CM);
  });
});
