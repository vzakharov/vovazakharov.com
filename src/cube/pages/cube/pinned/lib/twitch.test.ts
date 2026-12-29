import assert from 'node:assert/strict';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import {
  type Drawing,
  JOTTED_ON,
  pointsIn,
  STROKES,
} from '@/cube/shared/backend-protocol';
import type { RestroomPace } from '@/cube/entities/world';

import { waveIn } from '../../paper/index.test-only';
import { firstOf, jerked, type Twitch, twitchAt } from './twitch';

const SHEET = '3:1:-2/7';
const DRAWING: Drawing = [
  waveIn('ballpoint'),
  waveIn('marker'),
  waveIn('pencil'),
  { kind: 'crayon', ink: 0, points: [0, 0, JOTTED_ON.wide, JOTTED_ON.tall] },
  { kind: 'ballpoint', ink: 0, points: [350, 500] },
];

const HOUR_MS = 3_600_000;
/** A clock that runs true and stood at midnight at the epoch, so that its night falls at 20:00 UTC. */
const TRUE: RestroomPace = { speedup: 1, stoodAt: 0, isBackwards: false };

/** What the sheet is up to every 125 ms of the hour from `oclock`. */
const hourFrom = (oclock: number, sheet = SHEET): Twitch[] =>
  Array.from({ length: HOUR_MS / 125 }, (_, tick) =>
    twitchAt(sheet, TRUE, { epochMs: oclock * HOUR_MS + tick * 125 }),
  );

/** The share of that hour it is jerked for. */
const jerkedFor = (oclock: number): number => {
  const hour = hourFrom(oclock);
  return hour.filter(({ shown }) => shown !== null).length / hour.length;
};

/** The farthest any point of the drawing is from its place in `frame`. */
const farthestIn = (frame: number): number =>
  Math.max(
    ...jerked(SHEET, DRAWING, frame).flatMap(({ points }, stroke) =>
      points.map((at, i) =>
        Math.abs(at - (DRAWING[stroke]?.points[i] ?? Number.NaN)),
      ),
    ),
  );

await test('a drawing hangs still by day, and stirs the more the nearer the night is', () => {
  for (const oclock of [4, 12, 17]) {
    assert.ok(
      hourFrom(oclock).every(
        ({ frames, shown }) => frames.length === 0 && shown === null,
      ),
    );
  }
  const [first, second, night, late] = [18, 19, 20, 27].map((oclock) =>
    jerkedFor(oclock),
  );
  assert.ok(first !== undefined && second !== undefined);
  assert.ok(night !== undefined && late !== undefined);
  assert.ok(first > 0 && first < 0.06, String(first));
  assert.ok(second > 1.5 * first, String(second));
  assert.ok(night > 1.5 * second && night < 0.6, String(night));
  assert.ok(Math.abs(late - night) < 0.05, String(late));
});

await test('a fit is of the frames its hour is of, each harder than those before', () => {
  const ofHours = [18, 19, 20].map((oclock) => {
    const hour = hourFrom(oclock);
    assert.ok(
      hour.every(
        ({ frames, shown }) => shown === null || frames.includes(shown),
      ),
    );
    return [...new Set(hour.flatMap(({ frames }) => frames))];
  });
  assert.equal(new Set(ofHours.flat()).size, ofHours.flat().length);
  const [first = [], second = [], night = []] = ofHours.map((frames) =>
    frames.map((frame) => farthestIn(frame)),
  );
  assert.ok(Math.max(...first) < Math.max(...second));
  assert.ok(Math.max(...second) < Math.max(...night));
});

await test('two drawings twitch each in their own time, and one the same on any page', () => {
  const [here, again, there] = [SHEET, SHEET, '3:4:4/7'].map((sheet) =>
    hourFrom(20, sheet).map(({ shown }) => shown),
  );
  assert.deepEqual(here, again);
  assert.notDeepEqual(here, there);
});

await test('a jerked drawing is the same strokes a little out of place, and on the paper', () => {
  const { frames } = twitchAt(SHEET, TRUE, { epochMs: 20 * HOUR_MS });
  assert.ok(frames.length > 1);
  const seen = new Set([JSON.stringify(DRAWING)]);
  for (const frame of frames) {
    const drawn = jerked(SHEET, DRAWING, frame);
    seen.add(JSON.stringify(drawn));
    assert.deepEqual(STROKES.parse(drawn), drawn);
    assert.deepEqual(
      drawn.map(({ kind, ink, points }) => [kind, ink, points.length]),
      DRAWING.map(({ kind, ink, points }) => [kind, ink, points.length]),
    );
    const far = farthestIn(frame);
    assert.ok(far > 4 && far < 60, String(far));
  }
  assert.equal(seen.size, frames.length + 1);
});

await test('some of the strokes keep their place at first, and none do at night', () => {
  const movedAt = (oclock: number): number => {
    const { frames } = twitchAt(SHEET, TRUE, { epochMs: oclock * HOUR_MS });
    const many: Drawing = Array.from({ length: 100 }, () => waveIn('pencil'));
    const [frame] = frames;
    assert.ok(frame !== undefined);
    return jerked(SHEET, many, frame).filter(
      ({ points }, i) => !isDeepStrictEqual(points, many[i]?.points),
    ).length;
  };
  const evening = movedAt(18.5);
  assert.ok(evening > 5 && evening < 50, String(evening));
  assert.equal(movedAt(21), 100);
});

await test('the last strokes are the first to go, the one going from its end', () => {
  assert.deepEqual(firstOf(DRAWING, 1), DRAWING);
  assert.deepEqual(firstOf(DRAWING, 0), []);
  const half = firstOf(DRAWING, 0.5);
  assert.equal(pointsIn(half), Math.round(pointsIn(DRAWING) / 2));
  const [whole, broken, ...rest] = half;
  assert.deepEqual(whole, DRAWING[0]);
  assert.deepEqual(rest, []);
  assert.deepEqual(
    broken?.points,
    DRAWING[1]?.points.slice(0, broken?.points.length),
  );
});
