import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Press, spiralled, straight, type Stroke } from '../../line';
import { SILENT_SIGN } from '../../signs';
import { partsOf, unrolled, UNROLLS_AT } from './unrolled';

const [VOWEL, OTHER] = [2, 4];

/** A press of `[sign, at]`s, held still unless it was let go in the frame `hushed`. */
const pressed = (
  told: ReadonlyArray<readonly [sign: number, at: number]>,
  hushed: number | null = null,
): Press => ({
  shownFrom: 0,
  signs: told.map(([sign, at]) => ({ sign, at, high: 0, loud: 1 })),
  spoke: told.find(([sign]) => sign !== SILENT_SIGN)?.[1] ?? null,
  hushed,
});

const near = (a: number, b: number): void => {
  assert.ok(Math.abs(a - b) < 1e-9, `${String(a)} is not ${String(b)}`);
};

/** How far the first sign of `press` has run by `moment`. */
const runTo = (press: Press, moment: number): number =>
  partsOf(press, moment).at(-1)?.outer ?? 0;

describe('the line talk is written on', () => {
  const said = pressed([
    [VOWEL, 0],
    [SILENT_SIGN, 24],
    [OTHER, 60],
    [VOWEL, 71],
  ]);

  it('makes every sign and silence as long as it lasted', () => {
    const longs = partsOf(said, 1).map(({ inner, outer }) => outer - inner);
    const lasted = [0.29, 0.11, 0.36, 0.24];
    assert.equal(longs.length, lasted.length);
    for (const [i, long] of longs.entries())
      near(long, UNROLLS_AT * (lasted[i] ?? 0));
  });

  it('runs at one speed through sounds and silences', () => {
    for (let moment = 0.1; moment < 1.2; moment += 0.05) {
      near(runTo(said, moment + 0.05) - runTo(said, moment), UNROLLS_AT * 0.05);
    }
  });

  it('stops soon after the key is let go', () => {
    const over = pressed([[VOWEL, 0]], 50);
    assert.ok(runTo(over, 1.2) < UNROLLS_AT * 0.65);
    assert.ok(runTo(over, 1.2) - runTo(over, 0.9) < 0.01);
  });

  it('has nothing on it before the first sound', () => {
    assert.deepEqual(unrolled(straight(2), pressed([[SILENT_SIGN, 0]]), 3), []);
  });
});

const isDot = ({ points }: Stroke): boolean => points.length === 1;

describe('the ink on it', () => {
  const lineOf = spiralled();

  it('holds together for as long as the line holds it', () => {
    const inside = 0.95 * (lineOf.runsTo / UNROLLS_AT);
    const ink = unrolled(lineOf, pressed([[VOWEL, 0]]), inside);
    assert.ok(ink.length > 0);
    assert.ok(!ink.some((stroke) => isDot(stroke)));
  });

  it('comes apart into dots past that', () => {
    const past = 1.2 * (lineOf.runsTo / UNROLLS_AT);
    const ink = unrolled(lineOf, pressed([[VOWEL, 0]]), past);
    assert.ok(ink.some((stroke) => isDot(stroke)));
    assert.ok(ink.some((stroke) => !isDot(stroke)));
  });

  it('hangs in the air once the key is let go, then is dots, then nothing', () => {
    const over = pressed([[VOWEL, 0]], 60);
    assert.ok(unrolled(lineOf, over, 0.65).some((stroke) => !isDot(stroke)));
    const later = unrolled(lineOf, over, 1);
    assert.ok(later.length > 0 && later.every((stroke) => isDot(stroke)));
    assert.deepEqual(unrolled(lineOf, over, 1.8), []);
  });

  it('is fainter for silence than for sound', () => {
    const quiet = unrolled(
      straight(9),
      pressed([
        [VOWEL, 0],
        [SILENT_SIGN, 20],
      ]),
      1,
    );
    const darks = quiet.map(({ hides }) => hides);
    assert.ok(Math.min(...darks) < 0.6 && Math.max(...darks) === 1);
  });
});
