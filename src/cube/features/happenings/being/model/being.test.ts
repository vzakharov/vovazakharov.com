import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BEING_STATES,
  CLEANS_FOR,
  POSES_FOR,
} from '@/cube/shared/backend-protocol';
import { HUNT_SPEED, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  maze,
  mazeDoored,
  planted,
  type Quad,
  settingOf,
  traits,
  type Vec3,
} from '@/cube/entities/world';

import { IDLING } from '../../figure';
import { mannequin, onStand } from '../../staging';
import { firelightOf, type Someone, someoneAt } from './being';

const SINCE = 1_800_000_000_000;
const SEED = 1;
const room = { n: 7, x: 5n, y: 5n };
const body: Someone = {
  room,
  feet: [0.5, 0, 0.5],
  yaw: 0.4,
  scale: 1,
  going: { footfalls: 3.3, swiftness: 0.7 },
  watches: null,
};

type State = (typeof BEING_STATES)[number];
const being = (
  state: State,
  age: number,
  others: Partial<Someone> = {},
): Quad[] =>
  someoneAt(
    { ...body, ...others, being: { state, since: SINCE, seed: SEED } },
    SINCE + 1000 * age,
  );
const burnt = (quads: Quad[]) =>
  quads.filter(({ surface }) => surface === 'flame').length;
const heights = (quads: Quad[]) =>
  quads.flatMap(({ corners }) => corners).map(([, up]: Vec3) => up);

/** What a being of `seed` is left painted as, patch by patch. */
const burnsOf = (seed: number, state: State = 'hunting') =>
  someoneAt({ ...body, being: { state, since: SINCE, seed } }, SINCE)
    .map(({ paint }) => paint)
    .join('/');

/** How near a lunging face comes to its prey's eye `away` from its feet. */
const nearest = (away: number) => {
  const eye: Vec3 = [0.5 + away, 0.32, 0.5];
  const face = being('lunging', 2, { watches: eye })
    .filter(({ surface }) => surface === 'flame')
    .flatMap(({ corners }) => corners);
  return Math.min(
    ...face.map(([x, y, z]) => Math.hypot(x - eye[0], y - eye[1], z - eye[2])),
  );
};

const chance = (): number => 0.3;

/** `quads` as a set to compare, whichever is drawn first. */
const sorted = (quads: readonly Quad[]): string[] =>
  quads
    .map((quad) =>
      JSON.stringify(quad, (_, value: unknown) =>
        typeof value === 'bigint' ? String(value) : value,
      ),
    )
    .toSorted();

describe('a being', () => {
  it('is the same for whoever looks at one instant, in every state', () => {
    for (const state of BEING_STATES) {
      assert.deepEqual(being(state, 3.21), being(state, 3.21));
    }
  });

  it('is a few hundred quads at its most', () => {
    for (const state of BEING_STATES) {
      for (let age = 0; age < 30; age += 0.37) {
        const { length } = being(state, age);
        assert.ok(length < 700, `${state} at ${age}: ${length} quads`);
      }
    }
  });

  it('burns in poses, still between two of them', () => {
    const standing = { going: IDLING };
    const flame = (age: number) =>
      firelightOf(
        {
          ...body,
          ...standing,
          being: { state: 'lit', since: SINCE, seed: SEED },
        },
        SINCE + 1000 * age,
      )?.shines;
    const strengths = new Set(
      Array.from({ length: 100 }, (_, at) => flame(5 + at / 100)),
    );
    assert.ok(strengths.size > 2 && strengths.size < 10);
  });

  it('goes out tongue by tongue under the water, and gives no light after', () => {
    let last = Infinity;
    for (let age = 0; age < 12; age += 0.25) {
      const left = burnt(being('doused', age));
      assert.ok(left <= last, `${left} flames at ${age} after ${last}`);
      last = left;
    }
    assert.equal(last, 0);
    const out = {
      ...body,
      being: { state: 'doused', since: SINCE, seed: SEED },
    } as const;
    assert.ok(firelightOf(out, SINCE));
    assert.equal(firelightOf(out, SINCE + 12_000), null);
    assert.equal(firelightOf(body, SINCE), null);
  });

  it('leaves each its own burns, the same in every state', () => {
    const seeds = Array.from({ length: 50 }, (_, seed) => seed);
    assert.equal(new Set(seeds.map((seed) => burnsOf(seed))).size, 50);
    assert.equal(burnsOf(7, 'homing'), burnsOf(7));
  });

  it('leaves nothing of any head unburnt', () => {
    const [plain] = someoneAt(body, SINCE);
    for (let seed = 0; seed < 50; seed += 1) {
      const quads = someoneAt(
        { ...body, being: { state: 'hunting', since: SINCE, seed } },
        SINCE,
      );
      const head = quads.filter(({ corners }) =>
        corners.every(([, up]) => up > 0.31),
      );
      assert.ok(head.length > 6);
      assert.ok(head.every(({ paint }) => paint !== plain?.paint));
    }
  });

  it('keeps its soot, waist up only, through the hunt', () => {
    const paints = (state: State, age: number) =>
      new Set(being(state, age).map(({ paint }) => paint));
    const soot = paints('hunting', 0);
    assert.ok(soot.size > 2);
    assert.deepEqual(paints('hunting', 90), soot);
    const plain = someoneAt(body, SINCE).slice(0, 6);
    assert.deepEqual(
      new Set(
        being('hunting', 9)
          .slice(0, 6)
          .map(({ paint }) => paint),
      ),
      new Set(plain.map(({ paint }) => paint)),
    );
  });

  it('loses its soot on the way home, a patch at a time', () => {
    const clean = new Set(someoneAt(body, SINCE).map(({ paint }) => paint));
    const sooty = (age: number) =>
      being('homing', age).filter(({ paint }) => !clean.has(paint)).length;
    const left = [0, 10, 20, 30, CLEANS_FOR].map((age) => sooty(age));
    assert.ok((left[0] ?? 0) > 0);
    assert.deepEqual(
      left,
      left.toSorted((a, b) => b - a),
    );
    assert.equal(left.at(-1), 0);
  });

  it('is its mannequin to the last quad once it is posed and clean', () => {
    const setting = settingOf(
      mazeDoored(maze(planted.seed)),
      traits(planted.seed),
      room,
      null,
    );
    const wall = { ...room, isEast: true };
    for (const near of [null, wall]) {
      const run = { setting, chance, age: 95, portalNear: () => near };
      const poses = onStand(run);
      assert.ok(poses !== null);
      const back = { since: SINCE + 1000 * CLEANS_FOR, beat: 1 };
      const quads = someoneAt(
        {
          ...body,
          going: IDLING,
          being: { state: 'homing', since: SINCE, seed: SEED, back },
          poses,
        },
        back.since + 1000 * POSES_FOR,
      );
      const stood = mannequin({ ...run, n: 7, sinceEpoch: 0, lastsFor: 900 });
      assert.deepEqual(sorted(quads), sorted(stood.quads));
    }
  });

  it('bares its eyes first, and its mouth only close to its prey', () => {
    const at = (away: number) =>
      burnt(being('lunging', 2, { watches: [0.5 + away, 0.32, 0.5] }));
    assert.equal(burnt(being('hunting', 2)), 0);
    assert.equal(burnt(being('lunging', 0)), 0);
    const [eyes, maw] = [at(0.7), at(0.3)];
    assert.ok(eyes > 0 && maw > eyes);
  });

  it('throws its head right before its prey’s eyes', () => {
    assert.ok(nearest(0.4) > 0.25);
    assert.ok(nearest(0.18) < 0.03);
  });

  it('keeps a foot on the ground at a walk and leaves it at a run', () => {
    const lowest = (speed: number) =>
      Array.from({ length: 40 }, (_, at) =>
        Math.min(
          ...heights(
            someoneAt(
              { ...body, going: { footfalls: at / 20, swiftness: speed } },
              SINCE,
            ),
          ),
        ),
      );
    for (const speed of [0, 0.1, WALK_SPEED, HUNT_SPEED]) {
      for (const low of lowest(speed)) {
        assert.ok(Math.abs(low) < 1e-6, `${low} at ${speed}`);
      }
    }
    const running = lowest(RUN_SPEED);
    assert.ok(Math.min(...running) > -1e-6);
    assert.ok(Math.max(...running) > 0.01);
  });
});
