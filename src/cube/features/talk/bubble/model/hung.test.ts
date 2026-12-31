import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross, dot, forward, minus, type Quad } from '@/cube/entities/world';

import { CARD_WHITE, figureOf } from '../../drawing';
import type { Talk } from '../../line';
import { bubbleOf, talkDrawn } from './hung';
import { asideOf, type Talker } from './talker';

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
    const white = quads.filter(({ paint }) => paint === CARD_WHITE);
    assert.ok(white.length > 0);
    for (const { normal } of white) {
      assert.ok(dot(normal, forward(middle.yaw)) > 0.999);
    }
  });

  it('has every face wound the way it looks, scraps too, on either side of the head', () => {
    const drawn = [middle, at(0.5, 0.94, 0)].flatMap((talker) =>
      [true, false].flatMap((isHeard) => [
        talkDrawn(talk(null), 3, talker, { isHeard }),
        talkDrawn(talk(300), 3.1, talker, { isHeard }),
      ]),
    );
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
    const far = talkDrawn(talk(null), 3, middle, { isAfar: true });
    assert.ok(far.quads.length < near.quads.length / 2);
    assert.ok(far.ink.length > 0);
  });

  it('is gone with the talk', () => {
    assert.deepEqual(talkDrawn(talk(300), 6, middle), { quads: [], ink: [] });
    assert.deepEqual(talkDrawn([], 6, middle), { quads: [], ink: [] });
    assert.equal(bubbleOf(talk(300), 6, middle), null);
  });

  it('shows by its loudspeaker whether whoever sees it hears the talker', () => {
    const [off = -1, on = 0, onAfar = 0] = [
      {},
      { isHeard: true },
      { isHeard: true, isAfar: true },
    ].map(
      (seen) =>
        talkDrawn(talk(null), 3, middle, seen).quads.filter(
          ({ paint }) => paint === figureOf(true).paints.disc,
        ).length,
    );
    assert.equal(off, 0);
    assert.ok(on > 0 && onAfar > 0);
  });

  it('is where it is said to be, for as long as it has a loudspeaker', () => {
    for (const talker of [middle, at(0.5, 0.94, 0)]) {
      const bubble = bubbleOf(talk(null), 3, talker);
      assert.ok(bubble !== null);
      const { quads } = talkDrawn(talk(null), 3, talker);
      const offs = quads.flatMap(({ corners }) =>
        corners.map((corner) => Math.hypot(...minus(corner, bubble.at))),
      );
      assert.ok(Math.max(...offs) < 1.15 * bubble.reach);
      assert.ok(Math.max(...offs) > bubble.reach);
    }
    assert.ok(bubbleOf(talk(300), 3.35, middle) !== null);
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
          const { quads } = talkDrawn(talk(null), 3, at(x, z, yaw));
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
