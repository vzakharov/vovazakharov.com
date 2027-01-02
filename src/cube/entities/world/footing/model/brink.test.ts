import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Span } from '../../line';
import { TRACK_CLEAR } from '../../metro';
import type { Room } from '../../room';
import { marksBy, stripAlong } from './brink';
import { type Convex, convexSides, shared } from './convex';

/** A track from north to south, its middle on the west side of its room. */
const SPAN: Span = {
  from: { at: [300, 399], way: [0, 1] },
  to: { at: [300, 402], way: [0, 1] },
  ends: [false, false],
  crossed: null,
};
const roomAt = (x: number, y: number): Room => ({
  n: 20,
  x: BigInt(x),
  y: BigInt(y),
});
const marksIn = (spans: readonly Span[], room: Room) =>
  marksBy(
    spans,
    spans.map((span) => stripAlong(span, room, [-TRACK_CLEAR, TRACK_CLEAR])),
    room,
  );
/** How much of a room's floor two shapes both cover. */
function bothCover(one: Convex, other: Convex): number {
  let area = 0;
  for (const { a, b } of convexSides(shared(one, other) ?? []))
    area += (a.u * b.v - a.v * b.u) / 2;
  return area;
}
const across = (shape: Convex): [number, number] => {
  const us = shape.map(({ u }) => u);
  return [Math.min(...us), Math.max(...us)];
};

describe('a platform’s edge', () => {
  it('is laid with its stone first, and a strip to stand behind a step off', () => {
    const marks = marksIn([SPAN], roomAt(300, 400));
    assert.deepEqual(
      marks.map(({ as }) => as),
      ['coping', 'strip'],
    );
    const [coping = [0, 0], strip = [0, 0]] = marks.map(({ shape }) =>
      across(shape),
    );
    assert.ok(Math.abs(coping[0] - TRACK_CLEAR) < 1e-9);
    assert.ok(coping[1] < strip[0] && strip[1] < 1);
  });

  it('goes on into the room past the one its track is in', () => {
    const beyond: Span = {
      from: { at: [300.4, 399], way: [0, 1] },
      to: { at: [300.4, 402], way: [0, 1] },
      ends: [false, false],
      crossed: null,
    };
    const marks = marksIn([beyond], roomAt(301, 400));
    assert.ok(marks.some(({ as }) => as === 'strip'));
  });

  it('lays nothing twice, nor over another track', () => {
    const other: Span = {
      from: { at: [299, 400.9], way: [1, 0] },
      to: { at: [302, 400.9], way: [1, 0] },
      ends: [false, false],
      crossed: null,
    };
    const room = roomAt(300, 400);
    const marks = marksIn([SPAN, other], room);
    const pits = [SPAN, other].map((span) =>
      stripAlong(span, room, [-TRACK_CLEAR, TRACK_CLEAR]),
    );
    for (const [nth, { shape }] of marks.entries()) {
      for (const taken of [
        ...pits,
        ...marks.slice(nth + 1).map((mark) => mark.shape),
      ])
        assert.ok(bothCover(shape, taken) < 1e-9);
    }
  });
});
