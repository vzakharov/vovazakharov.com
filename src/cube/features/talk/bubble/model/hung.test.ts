import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cross,
  forward,
  minus,
  type Quad,
  type Vec3,
} from '@/cube/entities/world';

import type { Talk } from '../../line';
import { talkDrawn } from './hung';
import { asideOf, type Talker } from './talker';

const WHITE = 0xfd_fc_f7;

const talk = (hushed: number | null): Talk => [
  {
    shownFrom: 0,
    signs: [{ sign: 2, at: 0, high: 0, loud: 1 }],
    spoke: 0,
    hushed,
  },
];

const at = (x: number, z: number, yaw: number): Talker => ({
  room: { n: 9, x: 3n, y: 4n },
  at: [x, 0, z],
  yaw,
  scale: 1,
});

const dot = (a: Vec3, b: Vec3): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** How far to the right of `talker`, as they stand, the middle of `quads` is. */
const rightOf = (quads: readonly Quad[], { at: feet, yaw }: Talker): number => {
  const right = forward(yaw + Math.PI / 2);
  const offs = quads.flatMap(({ corners }) =>
    corners.map((corner) => dot(minus(corner, feet), right)),
  );
  return (Math.min(...offs) + Math.max(...offs)) / 2;
};

describe('a bubble in a room', () => {
  const middle = at(0.5, 0.5, 0.7);

  it('hangs to the right of whoever talks, its white side the way they face', () => {
    const { quads } = talkDrawn(talk(null), 3, middle);
    assert.ok(rightOf(quads, middle) > 0.03);
    const white = quads.filter(({ paint }) => paint === WHITE);
    assert.ok(white.length > 0);
    for (const { normal } of white) {
      assert.ok(dot(normal, forward(middle.yaw)) > 0.999);
    }
  });

  it('has every face wound the way it looks, scraps too', () => {
    const drawn = [
      talkDrawn(talk(null), 3, middle),
      talkDrawn(talk(300), 3.1, middle),
    ];
    for (const { quads } of drawn) {
      assert.ok(quads.length > 40);
      for (const { corners, normal } of quads) {
        const [a, b, c, d] = corners;
        const wound = cross(minus(c, a), minus(d, b));
        assert.ok(dot(wound, normal) >= -1e-12);
      }
    }
  });

  it('is made of less from afar', () => {
    const near = talkDrawn(talk(null), 3, middle);
    const far = talkDrawn(talk(null), 3, middle, true);
    assert.ok(far.quads.length < near.quads.length / 2);
    assert.ok(far.ink.length > 0);
  });

  it('is gone with the talk', () => {
    assert.deepEqual(talkDrawn(talk(300), 6, middle), { quads: [], ink: [] });
    assert.deepEqual(talkDrawn([], 6, middle), { quads: [], ink: [] });
  });
});

describe('the side a bubble hangs on', () => {
  it('is the right one, unless a wall is there and the left is free', () => {
    // Whoever faces east has the south wall, at 1, on their right.
    assert.equal(asideOf(at(0.5, 0.5, 0)).toSide, 1);
    assert.equal(asideOf(at(0.5, 0.94, 0)).toSide, -1);
    assert.equal(asideOf(at(0.5, 0.06, 0)).toSide, 1);
  });

  it('never leaps as they walk along and turn', () => {
    const step = 0.0005;
    for (let i = 0; i < 40; i += 1) {
      const [x, yaw] = [0.06 + 0.022 * i, i / 6];
      for (const [walked, turned] of [
        [step, 0],
        [0, step],
      ] as const) {
        const [was, is] = [
          asideOf(at(x, 0.93, yaw)),
          asideOf(at(x + walked, 0.93, yaw + turned)),
        ];
        assert.ok(Math.abs(was.toSide - is.toSide) < 0.15);
      }
    }
  });

  it('keeps the bubble off the walls wherever a body stands', () => {
    for (const x of [0.07, 0.1, 0.5, 0.93]) {
      for (const z of [0.07, 0.12, 0.93]) {
        for (let yaw = 0; yaw < 6.3; yaw += 0.35) {
          const { quads } = talkDrawn(talk(null), 3, at(x, z, yaw), true);
          for (const { corners } of quads) {
            for (const [cx, , cz] of corners) {
              const inside = Math.min(cx, 1 - cx, cz, 1 - cz);
              assert.ok(
                inside > 0,
                `${[x, z, yaw].join(',')}: ${String(inside)}`,
              );
            }
          }
        }
      }
    }
  });
});
