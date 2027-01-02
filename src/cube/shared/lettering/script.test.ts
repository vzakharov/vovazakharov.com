import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { alphabetOf, LETTERS } from './invented';
import { latinGlyph } from './latin';
import {
  glyphAt,
  glyphIn,
  LATIN,
  type Script,
  scriptOf,
  scriptOfLine,
} from './script';

const inventedOn = (n: number): string[] =>
  LETTERS.filter(
    (char) => glyphIn(char, scriptOf(n)) === alphabetOf(n).get(char),
  );

/** How many strokes floor `n` writes its letters and digits in. */
function pieces(n: number): number {
  let count = 0;
  for (const char of LETTERS) count += glyphIn(char, scriptOf(n)).lines.length;
  return count;
}

/** Lines enough that a share of their letters is near its chance. */
const LINES = Array.from({ length: 60 }, (_, nth) => `line ${String(nth)}`);

/** Which letters of `LETTERS`, written out in a line, are botched in `script`. */
const botchedIn = (script: Script): string[] =>
  LETTERS.filter(
    (char, nth) => glyphAt(char, nth, script) !== latinGlyph(char),
  );

describe('a floor’s script', () => {
  it('is plain Latin down to floor 8', () => {
    for (let n = 1; n <= 8; n += 1) {
      assert.deepEqual(scriptOf(n), { ...LATIN, storey: n });
      for (const char of LETTERS) {
        assert.equal(glyphIn(char, scriptOf(n)), latinGlyph(char));
      }
    }
  });

  it('swaps in more invented letters floor by floor, all by floor 40', () => {
    const counts = [9, 16, 24, 32, 40].map((n) => inventedOn(n).length);
    assert.ok((counts[0] ?? 0) <= 6, counts.join(', '));
    assert.deepEqual(
      counts,
      counts.toSorted((a, b) => a - b),
    );
    assert.equal(counts.at(-1), LETTERS.length);
    assert.equal(inventedOn(53).length, LETTERS.length);
  });

  it('keeps punctuation and arrows Latin on every whole floor', () => {
    for (const char of ['.', ':', '→', '↓']) {
      assert.equal(glyphIn(char, scriptOf(47)), latinGlyph(char));
    }
  });

  it('has one glyph a letter all over a floor', () => {
    for (const n of [20, 45, 60, 66]) {
      assert.deepEqual(glyphIn('m', scriptOf(n)), glyphIn('M', scriptOf(n)));
      assert.deepEqual(glyphIn('M', scriptOf(n)), glyphIn('M', scriptOf(n)));
    }
  });

  it('holds its strokes together to floor 53 and loosens them after', () => {
    assert.equal(scriptOf(53).looseness, 0);
    assert.equal(scriptOf(66).looseness, 1);
    const whole = alphabetOf(60).get('A');
    const loose = glyphIn('A', scriptOf(60));
    assert.notDeepEqual(loose.lines, whole?.lines);
    assert.equal(loose.advance, whole?.advance);
    assert.ok(
      loose.lines.every((line) =>
        line.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)),
      ),
    );
  });

  it('breaks strokes into more pieces the looser it gets', () => {
    assert.ok(pieces(66) > pieces(61));
    assert.ok(pieces(61) >= pieces(54));
  });
});

describe('a letter written', () => {
  it('is botched by chance, the surer the deeper the floor', () => {
    const shares = [12, 20, 26, 32, 38].map((n) => {
      const own = inventedOn(n);
      const written = LINES.map((line) => botchedIn(scriptOf(n, line)));
      for (const botched of written)
        assert.ok(botched.every((char) => own.includes(char)));
      const share = written.flat().length / (LINES.length * own.length);
      assert.ok(Math.abs(share - scriptOf(n).strangeness) < 0.08, `${share}`);
      return share;
    });
    assert.deepEqual(
      shares,
      shares.toSorted((a, b) => a - b),
    );
  });

  it('is rolled apart at each place of a line, in each line and on each sign', () => {
    const script = scriptOf(24, 'sign');
    const [own] = inventedOn(24);
    assert.ok(own !== undefined);
    const isBotchedAt = (nth: number): boolean =>
      glyphAt(own, nth, script) !== latinGlyph(own);
    assert.equal(new Set(LINES.map((_, nth) => isBotchedAt(nth))).size, 2);
    for (const other of [scriptOfLine(script, 'two'), scriptOf(24, 'other')])
      assert.notDeepEqual(botchedIn(other), botchedIn(script));
    assert.deepEqual(botchedIn(scriptOf(24, 'sign')), botchedIn(script));
  });

  it('is Latin down to floor 8, and never from floor 40 on', () => {
    for (const line of LINES) {
      assert.deepEqual(botchedIn(scriptOf(8, line)), []);
      assert.deepEqual(botchedIn(scriptOf(40, line)), LETTERS);
    }
  });
});
