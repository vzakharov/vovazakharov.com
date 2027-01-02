import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Line, PAUSE, type Uttered } from './line';
import { type Curve, FRAME_SECONDS, type Track, trackOf } from './track';
import { uttering } from './utter';
import type { Voice } from './voice';

const VOICE: Voice = {
  source: 'throat',
  hertz: 210,
  tract: 1,
  tempo: 1,
  airy: 0.1,
  lilt: 1,
  unsteady: 0,
  seed: 1,
};

const line = (tune: Line['tune'], ...phones: readonly Uttered[]): Line => ({
  text: 'x',
  tune,
  phones,
});

const along = ({ curves, ticks }: Track, curve: Curve): number[] =>
  [...curves[curve]].slice(0, ticks);

const DOOR: readonly Uttered[] = [
  { phone: 'd' },
  { phone: 'ow', stress: true },
];

/** The pitch of `said` in hertz, a frame at a time. */
const hertzOf = (said: Line): number[] =>
  along(trackOf(said, VOICE), 'semitones').map(
    (semitones) => VOICE.hertz * 2 ** (semitones / 12),
  );

describe('what a phrase ends on', () => {
  it('goes up where it is asked, and down where it is told', () => {
    const [asked, told] = (['rise', 'fall'] as const).map((tune) => {
      const pitch = hertzOf(line(tune, ...DOOR));
      return (pitch.at(-1) ?? 0) / (pitch[0] ?? 0);
    });
    assert.ok((asked ?? 0) > 1.2, String(asked));
    assert.ok((told ?? 0) < 1, String(told));
  });

  it('gives way to ticks the throat makes one by one', () => {
    const pitch = hertzOf(line('creak', ...DOOR));
    const last = pitch.slice(-100);
    assert.ok(Math.max(...pitch.slice(0, 40)) > 0.9 * VOICE.hertz);
    assert.ok(Math.max(...last) < 90 && Math.min(...last) > 50);
    const ticks = pitch.slice(-200);
    assert.ok(Math.max(...ticks) > 1.2 * Math.min(...ticks));
  });

  it('goes up before the line is over, and starts afresh after the pause', () => {
    const asked = [
      { phone: 'd' },
      { phone: 'ow', stress: true, ends: 'rise' },
    ] as const;
    const told = line('fall', ...DOOR, PAUSE, ...DOOR);
    const doubted = line('fall', ...asked, PAUSE, ...DOOR);
    const [plain, risen] = [hertzOf(told), hertzOf(doubted)];
    const half = Math.round(plain.length * 0.4);
    assert.ok(
      Math.max(...risen.slice(0, half)) >
        1.2 * Math.max(...plain.slice(0, half)),
    );
    const late = -Math.round(0.15 / FRAME_SECONDS);
    for (const [n, hertz] of risen.slice(late).entries()) {
      assert.ok(Math.abs(hertz - (plain.slice(late)[n] ?? 0)) < 1);
    }
  });
});

/** A sound between two doors, the throat giving over it or not. */
const between = (creaks: boolean): Line =>
  line(
    'fall',
    ...DOOR,
    { phone: 'm', creaks },
    { phone: 'ow', stress: true, creaks },
    ...DOOR,
  );

describe('a sound somebody makes their own', () => {
  it('creaks from where it begins to where it is over, and nowhere else', () => {
    const [plain, creaky] = [hertzOf(between(false)), hertzOf(between(true))];
    const given = creaky.flatMap((hertz, n) => (hertz < 90 ? [n] : []));
    const [from = 0, to = 0] = [given[0], given.at(-1)];
    assert.equal(given.length, to - from + 1);
    assert.ok(given.length * FRAME_SECONDS > 0.12, String(given.length));
    for (const [n, hertz] of creaky.entries()) {
      if (n > from - 50 && n < to + 50) continue;
      assert.ok(Math.abs(hertz - (plain[n] ?? 0)) < 1, String(n));
    }
  });

  it('lasts as much longer as it is drawn out', () => {
    const [usual, drawn] = [1, 2].map(
      (long) => trackOf(line('fall', { phone: 'ow', long }), VOICE).ticks,
    );
    assert.ok((drawn ?? 0) > 1.5 * (usual ?? Infinity));
  });

  it('is moved, its glide with it, and its third resonance left alone', () => {
    const plain = trackOf(line('fall', { phone: 'ow' }), VOICE);
    const moved = trackOf(
      line('fall', { phone: 'ow', shift: [1.1, 1.5] }),
      VOICE,
    );
    for (const [curve, by] of [
      ['f1', 1.1],
      ['f2', 1.5],
      ['f3', 1],
    ] as const) {
      const [was, is] = [along(plain, curve), along(moved, curve)];
      for (const [n, hertz] of is.entries()) {
        assert.ok(Math.abs(hertz / (was[n] ?? 1) - by) < 1e-3, curve);
      }
    }
  });
});

const heard = (creaky: boolean, said: Line): Float32Array => {
  const made = uttering(said, { ...VOICE, creaky }, 16_000);
  made.render(Infinity);
  return made.samples;
};
/** How much of its end is edge: what one sample is off the last, against all there is. */
const sharp = (samples: Float32Array): number => {
  const tail = samples.slice(-3200);
  const sum = (of: Float32Array): number =>
    of.reduce((all, one) => all + one * one, 0);
  return sum(tail.map((one, n) => one - (tail[n - 1] ?? one))) / sum(tail);
};

describe('a creaky throat', () => {
  it('ticks: every time it shuts it does so as quickly as ever', () => {
    const said = line('creak', ...DOOR);
    assert.ok(sharp(heard(true, said)) > 1.2 * sharp(heard(false, said)));
  });

  it('is any other throat at its own pitch', () => {
    const sung = line('flat', { phone: 'aa', note: 0 });
    assert.deepEqual(heard(true, sung), heard(false, sung));
  });
});
