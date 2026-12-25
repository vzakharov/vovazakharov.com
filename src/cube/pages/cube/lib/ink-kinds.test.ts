import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import { inkOf } from '@/cube/entities/world';

import { inked, straightIn, waveIn, widthOf } from './ink.test-kit';
import { NIBS } from './ink-nibs';

/** How the line of `kind` in `ink` stands against the sheet on the whole, and what share of its passes leaves any ink. */
function lookOf(kind: PenKind, apart: number, ink?: number) {
  const stroke = straightIn(kind, apart);
  const { lines } = inked([ink === undefined ? stroke : { ...stroke, ink }]);
  const laid = lines.reduce((sum, { long }) => sum + long, 0);
  const stands = lines.reduce((sum, { stands: s, long }) => sum + s * long, 0);
  const passes = NIBS[kind].threads.length * 5 * apart;
  return { stands: stands / laid, covers: laid / passes };
}

const [SLOW, FAST] = [8, 100];

/** How far from its middle the farthest edge of a line of `kind` is, twice. */
const across = (kind: PenKind): number =>
  Math.max(
    ...inked([straightIn(kind, SLOW)])
      .marks.flatMap((mark) => [...mark.matchAll(/[LM][^,]+,([\d.]+)/g)])
      .map(([, y]) => 2 * Math.abs(Number(y) - 200)),
  );

describe('the line of each kind', () => {
  for (const kind of PEN_KINDS) {
    it(`is legible in the palest inks a ${kind} comes in`, () => {
      for (const hue of [0, 60, 120, 180, 240, 300]) {
        const ink = inkOf(kind, hue, 0);
        assert.ok(lookOf(kind, SLOW, ink).stands > 1.9);
        assert.ok(lookOf(kind, FAST, ink).stands > 1.5);
      }
    });
  }

  it('is wide in a marker and a crayon and thin in a pencil, beside a ballpoint’s', () => {
    assert.ok(across('marker') > 2.5 * across('ballpoint'));
    assert.ok(across('crayon') > 2.5 * across('ballpoint'));
    assert.ok(across('pencil') < across('ballpoint'));
  });

  it('is as even in a marker drawn fast as in one drawn slowly, with no gap', () => {
    const [slow, fast] = [SLOW, FAST].map(
      (apart) => inked([straightIn('marker', apart)]).tones,
    );
    assert.deepEqual(fast, slow);
    assert.ok(lookOf('marker', FAST).covers >= 1);
    const [thick, thin] = [SLOW, FAST].map((apart) =>
      widthOf(straightIn('marker', apart)),
    );
    assert.ok(thin !== undefined && thick !== undefined && thin > 0.9 * thick);
  });

  it('is darker in a pencil where that goes slowly', () => {
    const [slow, fast] = [lookOf('pencil', SLOW), lookOf('pencil', FAST)];
    assert.ok(slow.stands > 1.3 * fast.stands);
  });

  it('is broken up by the paper in a pencil and a crayon', () => {
    for (const kind of ['pencil', 'crayon'] as const) {
      const { covers } = lookOf(kind, FAST);
      assert.ok(covers > 0.35 && covers < 0.95, `${kind}: ${covers}`);
    }
  });

  it('ends round in every kind but a ballpoint, half its width past its last point', () => {
    for (const kind of ['marker', 'pencil', 'crayon'] as const) {
      const { points } = waveIn(kind);
      const end = points.at(-2) ?? 0;
      const xs = inked([waveIn(kind)])
        .marks.flatMap((mark) => [...mark.matchAll(/[LM]([\d.]+),/g)])
        .map(([, x]) => Number(x));
      const past = Math.max(...xs) - end;
      const half = NIBS[kind].wide.slow / 2;
      assert.ok(past > 0.2 * half && past < half, `${kind}: ${past}`);
    }
  });
});
