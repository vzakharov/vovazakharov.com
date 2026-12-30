import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RUN_SPEED } from '@/cube/shared/lib/body';
import { UNALTERED } from '@/cube/entities/ledger';
import {
  CORNER_AT,
  isPast,
  offTo,
  type Pose,
  roomKey,
} from '@/cube/entities/world';
import type { Someone } from '@/cube/features/happenings';
import { plantedWalls } from '@/cube/features/player';

import {
  clearedFor,
  type DeathScene,
  DYING,
  dyingAt,
  dyingEye,
  eyeOf,
  killerOf,
  stagedDeath,
} from './dying';

const AT = { room: '9/4/4', v: 0.5, eyeAbove: 0.32, scale: 1, yaw: 0 };
const death = (u: number, off: number, v = 0.5) => ({
  pose: { ...AT, u, v },
  by: { ...AT, u: u + off, v },
  at: 5000,
});
type Killed = ReturnType<typeof death>;

const BASE = { pace: [0, 0], epochMs: 9000, still: false } as const;

/** The scene of `killed` for who saw the being come, turned to `yaw`. */
const seen = (
  killed: Killed,
  yaw = 0,
  rest: Partial<Parameters<typeof stagedDeath>[1]> = {},
): DeathScene =>
  stagedDeath(killed, {
    ...BASE,
    pose: { ...eyeOf(killed.pose), yaw },
    by: {
      ...killerOf(killed),
      yaw: 1,
      going: { footfalls: 7.5, swiftness: RUN_SPEED },
      since: 8500,
      seed: 11,
    },
    ...rest,
  });

/** The scene of `killed` for who comes back to it. */
const unseen = (killed: Killed): DeathScene =>
  stagedDeath(killed, { ...BASE, pose: eyeOf(killed.pose), by: null });

/** From `pose` to `killer`, east and south. */
const offOf = (pose: Pose, { room, feet: [u, , v] }: Someone) =>
  offTo(pose, { ...room, u, v });

/** How far off its gaze `pose` has the body of `killer`. */
const offGaze = (pose: Pose, killer: Someone): number => {
  const [du, dv] = offOf(pose, killer);
  const turn = Math.atan2(dv, du) - pose.yaw;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
};

/** Moments of `scene`, a frame apart, until nothing is seen. */
const moments = ({ contact }: DeathScene): number[] =>
  Array.from(
    { length: Math.ceil((contact + DYING.dark) * 60) },
    (_, frame) => frame / 60,
  );

describe('the scene of a death', () => {
  it('has no mannequin in its room, though the killer has gone home to it', () => {
    const stands = new Map([
      ['9/4/4', 12],
      ['9/4/5', 7],
    ]);
    const world = { ...UNALTERED, mannequins: stands };
    const { mannequins } = clearedFor(world, { n: 9, x: 4n, y: 4n });
    assert.equal(mannequins.get('9/4/4'), null);
    assert.equal(mannequins.get('9/4/5'), 7);
    assert.equal(stands.get('9/4/4'), 12);
  });

  it('begins as both of them were drawn, burns and all', () => {
    const scene = seen(death(0.5, 0.4), 2);
    const { pose, killer } = dyingAt(scene, 0);
    assert.deepEqual(pose, scene.pose);
    assert.ok(Math.abs(killer.feet[0] - 0.9) < 1e-9);
    assert.equal(killer.yaw, 1);
    assert.equal(killer.going.footfalls, 7.5);
    assert.deepEqual(killer.being, {
      state: 'lunging',
      since: 8500,
      seed: 11,
    });
  });

  it('is one motion, the being only ever nearer', () => {
    const came = [0.1, 0.17, 0.3, 0.45, 0.9].flatMap((off) =>
      [0, 1, Math.PI].map((yaw) => seen(death(0.05, off), yaw)),
    );
    const scenes = [
      ...came,
      unseen(death(0.5, 0.3)),
      unseen(death(0.05, -0.04)),
    ];
    for (const scene of scenes) {
      let last = Infinity;
      for (const t of moments(scene)) {
        const { pose, killer } = dyingAt(scene, t);
        const far = Math.hypot(...offOf(pose, killer));
        assert.ok(far <= last + 1e-9, `${far} after ${last}`);
        assert.ok(last === Infinity || last - far < 0.04, 'no jump');
        last = far;
      }
      assert.ok(last <= 0.18);
    }
  });

  it('has the eye on the face before it is had, whichever way it was turned', () => {
    for (const yaw of [0, 1, Math.PI, -2]) {
      const scene = seen(death(0.7, -0.3), yaw);
      assert.ok(scene.contact < 0.6);
      for (const t of moments(scene).filter((at) => at > 0.6 * scene.contact)) {
        const { pose, killer } = dyingAt(scene, t);
        assert.ok(offGaze(pose, killer) < 0.02);
      }
    }
  });

  it('lets the body go on in its stride, short of the walls', () => {
    const on = (u: number) => {
      const scene = seen(death(u, -0.3), 0, { pace: [RUN_SPEED, 0] });
      const slid = moments(scene).map((t) => dyingAt(scene, t).pose.u - u);
      return slid;
    };
    const slid = on(0.5);
    assert.ok(Math.abs((slid[1] ?? 0) - RUN_SPEED / 60) < 1e-3);
    assert.ok(Math.max(...slid) > 0.05 && Math.max(...slid) < 0.2);
    assert.ok(Math.max(...on(0.91)) < 0.02);
  });

  it('has one nobody saw come stand within the walls till it does', () => {
    const scene = unseen(death(0.05, -0.04));
    for (const t of [-0.9, -0.1, ...moments(scene)]) {
      const { pose, killer } = dyingAt(scene, t);
      assert.ok(killer.feet[0] > 0.05 && killer.feet[0] < 0.95);
      assert.equal(killer.being?.state, t < 0 ? 'hunting' : 'lunging');
      if (t < 0) assert.deepEqual(pose, scene.pose);
    }
  });

  it('has neither of them cross a slanted wall', () => {
    const [slanted] = Array.from({ length: 4096 }, (_, i) => ({
      n: 7,
      x: BigInt(i % 64),
      y: BigInt(Math.floor(i / 64)),
    })).flatMap((room) =>
      plantedWalls.slants.cutsOf(room).map(({ corner }) => ({ room, corner })),
    );
    assert.ok(slanted !== undefined);
    const { room, corner } = slanted;
    const { u, v } = CORNER_AT[corner];
    // Towards the wall, from a step short of it.
    const [east, south] = [2 * u - 1, 2 * v - 1];
    const at = { ...AT, room: roomKey(room), u: 0.5, v: 0.5 };
    const by = { ...at, u: 0.5 + 0.1 * east, v: 0.5 + 0.1 * south };
    const came = unseen({ pose: at, by, at: 5000 });
    const ran = stagedDeath(
      { pose: at, by, at: 5000 },
      {
        ...BASE,
        pose: { ...eyeOf(at), u: 0.5 + 0.15 * east, v: 0.5 + 0.15 * south },
        pace: [east * RUN_SPEED, south * RUN_SPEED],
        by: null,
      },
    );
    for (const scene of [came, ran]) {
      for (const t of [-0.5, ...moments(scene)]) {
        const { pose, killer } = dyingAt(scene, t);
        const [du, dv] = offOf(pose, killer);
        assert.ok(!isPast(pose, corner));
        assert.ok(!isPast({ u: pose.u + du, v: pose.v + dv }, corner));
      }
    }
  });

  it('stands the being in the room its feet are in', () => {
    const { killer } = dyingAt(seen(death(0.1, -0.3)), 0);
    assert.equal(killer.room.x, 3n);
    assert.ok(Math.abs(killer.feet[0] - 0.8) < 1e-9);
    assert.ok(Math.abs((killer.watches?.[0] ?? 0) - 1.1) < 1e-9);
  });

  it('moves neither the eye nor the face for who asks for stillness', () => {
    const scene = seen(death(0.5, -0.16), 0, { still: true });
    const [first, last] = [0, scene.contact + DYING.dark].map((t) =>
      dyingAt(scene, t),
    );
    assert.deepEqual(first?.pose, last?.pose);
    assert.deepEqual(first?.killer, last?.killer);
  });
});

describe('dyingEye', () => {
  it('is where the player is, a step on or through a door included, unless that is elsewhere', () => {
    const killed = death(0.95, 0.16);
    const eye = eyeOf(killed.pose);
    const on = { ...eye, x: 5n, u: 0.05 };
    assert.equal(dyingEye(killed, on), on);
    for (const elsewhere of [{ x: 6n }, { n: 10 }, { eyeAbove: -0.1 }]) {
      assert.deepEqual(dyingEye(killed, { ...eye, ...elsewhere }), eye);
    }
  });
});
