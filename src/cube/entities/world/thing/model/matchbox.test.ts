import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3, unit3, type Vec3 } from '@/gpu/shared/view';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import type { Label } from '@/cube/shared/matchbox-label';

import { minus, UP } from '../../room';
import { matchQuads } from './match';
import { MATCHBOX, matchboxQuads } from './matchbox';

const room = { n: 7, x: 1n, y: 2n };
const centre: Vec3 = [0.4, 0.2, 0.6];

/** A square, and a pentagon over it. */
const label: Label = {
  paper: 0xe8_d6_a4,
  prints: [
    {
      paint: 0xa8_14_10,
      patches: [
        [
          [-1, -0.8],
          [1, -0.8],
          [1, 0.8],
          [-1, 0.8],
        ],
      ],
    },
    {
      paint: 0xf4_b4_1c,
      patches: [
        [
          [0, -0.5],
          [0.5, 0],
          [0.3, 0.6],
          [-0.3, 0.6],
          [-0.5, 0],
        ],
      ],
    },
  ],
};

const drawnOut = matchboxQuads(
  { centred: centre, lengthwise: [1, 0, 0], faceward: UP },
  1,
  room,
  label,
  { drawn: 1, holds: 10 },
);
const lying = matchboxQuads(
  { centred: centre, lengthwise: [1, 0, 0], faceward: UP },
  1,
  room,
  label,
);

describe('matchboxQuads', () => {
  it('faces every quad out, its corners the way round its normal says', () => {
    for (const { corners, normal } of drawnOut) {
      const [a, b, , d] = corners;
      const wound = unit3(cross3(minus(b, a), minus(d, a)));
      assert.ok(dot3(wound, normal) > 0.999);
    }
    for (const {
      corners: [a],
      normal,
    } of lying) {
      assert.ok(dot3(minus(a, centre), normal) > 0, 'outwards');
    }
  });

  it('is a box of its size, give or take its print', () => {
    const spread = (axis: 0 | 1 | 2) => {
      const along = lying.flatMap(({ corners }) => corners.map((c) => c[axis]));
      return Math.max(...along) - Math.min(...along);
    };
    const print = 0.0005;
    assert.ok(Math.abs(spread(0) - MATCHBOX.long) < print);
    assert.ok(Math.abs(spread(1) - MATCHBOX.tall) < print);
    assert.ok(Math.abs(spread(2) - MATCHBOX.wide) < print);
  });

  it('has its label printed, each ink over the last', () => {
    const [under, over] = label.prints.map(({ paint }) =>
      lying.filter((quad) => quad.paint === paint),
    );
    assert.equal(under?.length, 1);
    assert.equal(over?.length, 2, 'five corners in two quads');
    const [low, high] = [under[0]?.corners[0][1], over[0]?.corners[0][1]];
    assert.ok(low !== undefined && high !== undefined && low < high);
  });

  it('shows the matches in it, and only with its drawer out', () => {
    const heads = (quads: typeof lying) =>
      quads.filter(({ surface }) => surface === 'wood').length;
    assert.equal(heads(lying), 0);
    assert.equal(
      heads(drawnOut),
      MATCHBOX_HOLDS *
        matchQuads({ tail: centre, pointing: UP }, 1, room).length,
    );
  });
});
