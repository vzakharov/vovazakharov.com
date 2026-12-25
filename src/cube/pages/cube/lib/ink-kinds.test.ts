import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import { hex } from '@/cube/shared/lib/colour';
import { inkOf } from '@/cube/entities/world';

import { gapOf, inked, straightIn, waveIn, widthOf } from './ink.test-kit';
import { NIBS } from './ink-nibs';
import { SHEET_TONE } from './sheet-paper';

/** Every ink pens of `kind` come in. */
const inksOf = (kind: PenKind): number[] => [
  ...new Set(Array.from({ length: 1000 }, (_, i) => inkOf(kind, i / 1000))),
];

/** How a line of `kind` in `ink`, its points `apart`, stands against the sheet on the whole, by its light and by its colour, and what share of its passes leaves any ink. */
function lookOf(kind: PenKind, apart: number, ink?: number) {
  const stroke = straightIn(kind, apart);
  const { lines } = inked([ink === undefined ? stroke : { ...stroke, ink }]);
  const laid = lines.reduce((sum, { long }) => sum + long, 0);
  const stands = lines.reduce((sum, { stands: s, long }) => sum + s * long, 0);
  const tells = lines.reduce(
    (sum, { tone, long }) => sum + gapOf(tone, SHEET_TONE) * long,
    0,
  );
  const passes = NIBS[kind].threads.length * 5 * apart;
  return { stands: stands / laid, tells: tells / laid, covers: laid / passes };
}

const [SLOW, FAST] = [8, 100];

/** How far from its middle the farthest edge of a line of `kind` is, twice. */
const across = (kind: PenKind): number =>
  Math.max(
    ...inked([straightIn(kind, SLOW)])
      .marks.map((mark) => mark.split(' '))
      .flatMap(([, wide, ...path]) =>
        path.map(
          (point) =>
            2 * Math.abs(Number(point.split(',')[1]) - 200) + Number(wide),
        ),
      ),
  );

describe('the line of each kind', () => {
  for (const kind of PEN_KINDS) {
    it(`is legible in every ink a ${kind} comes in`, () => {
      for (const ink of inksOf(kind)) {
        for (const apart of [SLOW, FAST]) {
          const { tells } = lookOf(kind, apart, ink);
          assert.ok(tells > 0.14, `${ink.toString(16)}: ${tells}`);
        }
      }
    });

    it(`tells every ink of a ${kind} from the others`, () => {
      const inks = inksOf(kind);
      for (const [i, ink] of inks.entries()) {
        for (const other of inks.slice(i + 1)) {
          const gap = gapOf(hex(ink), hex(other));
          const said = [ink, other].map((one) => one.toString(16)).join(', ');
          assert.ok(gap > 0.07, `${said}: ${gap}`);
        }
      }
    });
  }

  it('is widest in a lipstick, wide in a marker and a crayon and thin in a pencil, beside a ballpoint’s', () => {
    assert.ok(across('lipstick') > 1.2 * across('marker'));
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

  it('is of more and less grease across a lipstick’s, and hardly broken up', () => {
    for (const apart of [SLOW, FAST]) {
      const { covers } = lookOf('lipstick', apart);
      assert.ok(covers > 0.8, String(covers));
      assert.ok(inked([straightIn('lipstick', apart)]).tones.size > 3);
    }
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
    for (const kind of ['marker', 'pencil', 'crayon', 'lipstick'] as const) {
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
