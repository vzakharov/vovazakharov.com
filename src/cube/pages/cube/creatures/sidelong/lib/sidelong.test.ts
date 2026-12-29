import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  dot,
  maze,
  mazeDoored,
  minus,
  planted,
  plus,
  type Quad,
  restroomsFrom,
  roomAt,
  settingOf,
  times,
  traits,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';
import { furnish, pinSpotIn } from '@/cube/features/decor';
import { CREATURES } from '@/cube/features/happenings';

import type { NightScene } from '../../scene';
import { stanceOn } from './ground';
import { nightOf } from './night';
import { afootIn, beatOf, sidelong } from './sidelong';

const creature = CREATURES.find(({ name }) => name === 'sidelong');
if (creature === undefined) throw new Error('It is not in the list');
const rolled = maze(planted);
const [found] = restroomsFrom(rolled, roomAt(creature.restroom), 1);
if (found === undefined) throw new Error('It has no restroom');
const setting = settingOf(
  mazeDoored(rolled),
  traits(planted.seed),
  found.room,
  null,
);
const spot = pinSpotIn(setting);
if (spot === null) throw new Error('Its sheet hangs nowhere');

/** How long a night there lasts, in seconds, and which of them the tests watch. */
const LASTS = 1836;
const NIGHTS = [0, 1, 325_617] as const;

const FALLS = 1_798_200_000;
const at = (since: number, night = 0): NightScene => ({
  creature,
  night,
  sinceDusk: since,
  untilDawn: LASTS - since,
  offPaper: Math.min(1, since / 24, (LASTS - since) / 24),
  epochMs: (FALLS + since) * 1000,
  setting,
  spot,
});

const seconds = (from: number, to: number, step: number): number[] =>
  Array.from(
    { length: Math.floor((to - from) / step) },
    (_, nth) => from + nth * step,
  );

type Box = readonly [Vec3, Vec3];
const boxOf = (points: readonly Vec3[]): Box => {
  const by = (pick: (...of: number[]) => number): Vec3 => [
    pick(...points.map((point) => point[0])),
    pick(...points.map((point) => point[1])),
    pick(...points.map((point) => point[2])),
  ];
  return [by(Math.min), by(Math.max)];
};
const meet = ([a, b]: Box, [c, d]: Box): boolean =>
  a[0] <= d[0] &&
  c[0] <= b[0] &&
  a[1] <= d[1] &&
  c[1] <= b[1] &&
  a[2] <= d[2] &&
  c[2] <= b[2];

const edgesOf = ({ corners: [a, b, c, d] }: Quad): Array<[Vec3, Vec3]> => [
  [a, b],
  [b, c],
  [c, d],
  [d, a],
];

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Whether the stretch from `from` to `to` goes through `quad`. */
function pierces([from, to]: [Vec3, Vec3], quad: Quad): boolean {
  const { normal, corners } = quad;
  const [a, b] = [from, to].map((end) => dot(minus(end, corners[0]), normal));
  if (a === undefined || b === undefined || a * b >= 0) return false;
  const through = plus(from, times(minus(to, from), a / (a - b)));
  return edgesOf(quad).every(
    ([p, q]) => dot(cross(minus(q, p), minus(through, p)), normal) >= 0,
  );
}

/** What stands there, the drain apart, which lies flat in the floor. */
const still = furnish(setting, [])
  .map((quad) => ({ quad, box: boxOf(quad.corners) }))
  .filter(({ box: [, most] }) => most[1] > 0.003);

await describe('sidelong', async () => {
  await it('keeps inside the walls, over the floor and under the ceiling', () => {
    for (const night of NIGHTS) {
      for (const since of seconds(0.2, LASTS, 7.3)) {
        for (const { corners } of sidelong(at(since, night)).quads) {
          for (const [u, up, v] of corners) {
            const isIn =
              u > WALL_HALF - 0.003 &&
              u < 1 - WALL_HALF &&
              v > WALL_HALF - 0.003 &&
              v < 1 - WALL_HALF &&
              up > -0.003 &&
              up < CEILING_HEIGHT;
            assert.ok(
              isIn,
              `${String(night)}/${String(since)}: ${[u, up, v].join(', ')}`,
            );
          }
        }
      }
    }
  });

  await it('goes through nothing that stands there', () => {
    const met = new Map<string, number>();
    for (const night of NIGHTS) {
      for (const since of seconds(0.2, LASTS, 5.9)) {
        const { quads } = sidelong(at(since, night));
        const whole = boxOf(quads.flatMap(({ corners }) => corners));
        const near = still.filter(({ box }) => meet(box, whole));
        const hits = quads
          .flatMap((quad) => edgesOf(quad))
          .filter((edge) => {
            const box = boxOf(edge);
            return near.some(
              (thing) => meet(thing.box, box) && pierces(edge, thing.quad),
            );
          });
        const beat = beatOf(at(since, night));
        const doing =
          beat === null ? 'wall' : 'doing' in beat ? beat.doing : 'going';
        if (hits.length > 0) {
          met.set(`${String(night)}/${since.toFixed(1)} ${doing}`, hits.length);
        }
      }
    }
    assert.deepEqual([...met], []);
  });

  await it('moves without a jump, whatever it goes from and to', () => {
    const step = 1 / 30;
    for (const night of NIGHTS) {
      const { from, to } = afootIn(at(0, night));
      const seams = nightOf(at(0, night), from, to).map(
        (beat) => beat.beginsAt,
      );
      const watched = [
        ...seconds(0.1, from + 2, 0.1).flatMap((since) => [
          since,
          since + step,
        ]),
        ...seconds(LASTS - 30, LASTS - 0.1, 0.1).flatMap((since) => [
          since,
          since + step,
        ]),
        ...seams.flatMap((seam) => seconds(seam - 0.2, seam + 0.2, step)),
        ...seconds(from, to, 11.3).flatMap((since) => [since, since + step]),
      ].toSorted((a, b) => a - b);
      let before: { since: number; quads: readonly Quad[] } | null = null;
      for (const since of watched) {
        const { quads } = sidelong(at(since, night));
        if (
          before?.quads.length === quads.length &&
          since - before.since <= step * 1.01
        ) {
          const was = before.quads;
          const far = Math.max(
            ...quads.map(({ corners: [corner] }, nth) =>
              Math.hypot(...minus(corner, was[nth]?.corners[0] ?? corner)),
            ),
          );
          assert.ok(
            far < 0.04,
            `${String(night)}/${String(since)}: ${String(far)}`,
          );
        }
        before = { since, quads };
      }
    }
  });

  await it('fills its whole night, and stands its head up once in each', () => {
    for (const night of Array.from({ length: 40 }, (_, nth) => nth)) {
      const { from, to } = afootIn(at(0, night));
      const beats = nightOf(at(0, night), from, to);
      let now = from;
      for (const beat of beats) {
        assert.ok(Math.abs(beat.beginsAt - now) < 1e-6);
        assert.ok(beat.spans > 0);
        now = beat.beginsAt + beat.spans;
      }
      assert.ok(Math.abs(now - to) < 1e-6);
      const doings = beats.flatMap((beat) =>
        'doing' in beat ? [beat.doing] : [],
      );
      assert.equal(doings.filter((doing) => doing === 'undo').length, 1);
      assert.equal(doings.filter((doing) => doing === 'retie').length, 1);
      assert.ok(new Set(doings).size >= 8, doings.join(' '));
      for (const beat of beats) {
        if (!('track' in beat)) continue;
        assert.ok(
          Number.isFinite(stanceOn(beat.track, beat.track.footage).yaw),
        );
      }
    }
  });

  await it('sounds each of its sounds as one, however often it is asked', () => {
    const heard = new Map<number, string>();
    for (const since of seconds(0, LASTS, 0.9)) {
      for (const { cue, sinceEpoch } of sidelong(at(since)).sounds) {
        assert.ok(sinceEpoch <= FALLS + since + 0.06);
        assert.equal(heard.get(sinceEpoch) ?? cue, cue);
        heard.set(sinceEpoch, cue);
      }
    }
    assert.ok(heard.size > 20);
    const cues = new Set(heard.values());
    assert.ok(cues.has('knock') && cues.has('pop') && cues.has('thud'));
  });
});
