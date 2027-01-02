import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import {
  cross,
  dot,
  minus,
  type Quad,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { badgeOf, matchlightOf, playerAt, type SomePlayer } from './player';

const player: SomePlayer = {
  room: { n: 7, x: 5n, y: 5n },
  feet: [0.5, 0, 0.5],
  yaw: 0,
  scale: 1,
  going: { footfalls: 3.3, swiftness: 0.3 },
  badge: 'Mey Buzbof',
};

/** The badge worn by `player` with `others` changed. */
const worn = (others: Partial<SomePlayer> = {}, seconds = 0) => {
  const badge = badgeOf({ ...player, ...others }, seconds);
  assert.ok(badge);
  return badge;
};

const middle = ([a, , c]: Quad['corners']): Vec3 => [
  (a[0] + c[0]) / 2,
  (a[1] + c[1]) / 2,
  (a[2] + c[2]) / 2,
];

const flameOf = (quads: readonly Quad[]) =>
  quads.filter(({ surface }) => surface === 'flame');

/** How high the higher of a body's hands goes. */
const handsUp = (quads: readonly Quad[]) =>
  Math.max(
    ...quads
      .filter(({ surface }) => surface === 'skin')
      .map(({ corners }) => middle(corners)[1]),
  );

const skinOf = (fromAfar: boolean) =>
  playerAt(player, 0, fromAfar).filter(({ surface }) => surface === 'skin');

describe('a player’s hands', () => {
  it('are at the end of each arm, and from afar are left off', () => {
    const across = skinOf(false).map(({ corners }) => middle(corners)[2]);
    assert.ok(across.some((z) => z < 0.45));
    assert.ok(across.some((z) => z > 0.55));
    assert.equal(skinOf(true).length, 0);
  });

  it('hang to the thighs, clear of the floor and below the hips', () => {
    const { badge: _, ...idle } = player;
    const going = { footfalls: 0, swiftness: 0 };
    const heights = playerAt({ ...idle, going }, 0)
      .filter(({ surface }) => surface === 'skin')
      .map(({ corners }) => middle(corners)[1] / 0.35);
    assert.ok(Math.min(...heights) > 0.33);
    assert.ok(Math.max(...heights) < 0.5);
  });
});

describe('a match another player holds', () => {
  const STRUCK = 1_800_000_000;
  const holder = { ...player, struck: 1000 * STRUCK };
  const at = (since: number, fromAfar = false) =>
    playerAt(holder, STRUCK + since, fromAfar);

  it('burns for as long as it does in their own hand, and lights the room as long', () => {
    for (const since of [0.1, 5, MATCH_BURNS_FOR - 0.1]) {
      assert.ok(flameOf(at(since)).length > 0, `${since}`);
      assert.ok(matchlightOf(holder, STRUCK + since), `${since}`);
    }
    for (const since of [-1, MATCH_BURNS_FOR, 60]) {
      assert.equal(flameOf(at(since)).length, 0, `${since}`);
      assert.equal(matchlightOf(holder, STRUCK + since), null);
    }
    assert.equal(matchlightOf(player, STRUCK), null);
  });

  it('is held up clear of the head and the trunk, and the hand goes down once it is out', () => {
    const hanging = handsUp(playerAt(player, STRUCK));
    assert.ok(handsUp(at(1)) > hanging + 0.1);
    assert.ok(handsUp(at(MATCH_BURNS_FOR + 0.2)) > hanging + 0.1);
    for (const since of [-1, 60])
      assert.deepEqual(at(since), playerAt(player, STRUCK + since));
    const [x, up, z] = matchlightOf(holder, STRUCK + 5)?.hangs ?? [0, 0, 0];
    const others = playerAt(player, STRUCK + 5).flatMap(
      ({ corners }) => corners,
    );
    assert.ok(up > Math.max(...others.map((corner) => corner[1])), `${up} up`);
    assert.ok(x > 0.57, 'ahead of who faces east');
    assert.ok(z > 0.54, 'and to their right');
  });

  it('shows its flame on every side, by the light it gives', () => {
    const flame = flameOf(at(5));
    for (const from of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const yaw = (from * Math.PI) / 4;
      const eye: Vec3 = [Math.cos(yaw), 0, Math.sin(yaw)];
      assert.ok(flame.some(({ normal }) => dot(normal, eye) > 0.7));
    }
    const hangs = matchlightOf(holder, STRUCK + 5)?.hangs;
    assert.ok(hangs);
    for (const { corners } of flame)
      assert.ok(Math.hypot(...minus(middle(corners), hangs)) < 0.01);
  });

  it('is in the same hand from afar', () => {
    assert.deepEqual(at(5, true), at(5));
  });
});

describe('a badge', () => {
  it('is on no body without a name', () => {
    const { badge: _, ...nobody } = player;
    assert.equal(badgeOf(nobody, 0), null);
    assert.equal(playerAt(player, 0).length - playerAt(nobody, 0).length, 18);
  });

  it('faces the way the body does, read left to right from in front', () => {
    const { says, face } = worn();
    assert.equal(says, 'Mey Buzbof');
    assert.ok(face.normal[0] > 0.99);
    // Who looks at a body facing east has the south on their left.
    const [left, right, top] = face.corners;
    assert.ok(left[2] > right[2]);
    assert.ok(top[1] > right[1]);
    const turned = cross(minus(right, left), minus(top, right));
    assert.ok(dot(unit(turned), face.normal) > 0.99);
  });

  it('is on the left breast, clear of the card behind it', () => {
    const { face } = worn();
    const [x, up, z] = middle(face.corners);
    assert.ok(up > 0.22 && up < 0.3, `${up} up`);
    assert.ok(z < 0.5, 'to the body’s left');
    const skin = playerAt(player, 0).flatMap(({ corners }) =>
      corners.filter(
        ([, y, south]) => Math.abs(y - up) < 0.01 && Math.abs(south - z) < 0.02,
      ),
    );
    assert.ok(skin.length > 0);
    assert.ok(skin.every(([ahead]) => ahead < x));
  });

  it('hangs plumb from a chest that leans over it, and off that chest', () => {
    const going = { footfalls: 3.3, swiftness: 1 };
    const { face } = worn({ going });
    assert.ok(Math.abs(face.normal[1]) < 1e-9);
  });

  it('goes with the chest, up and down with a run', () => {
    const running = { swiftness: 0.8 };
    const heights = Array.from({ length: 10 }, (_, at) => {
      const going = { ...running, footfalls: at / 10 };
      return middle(worn({ going }).face.corners)[1];
    });
    assert.ok(Math.max(...heights) - Math.min(...heights) > 0.005);
    const shrunk = middle(worn({ scale: 0.5 }).face.corners)[1];
    assert.ok(Math.abs(shrunk / middle(worn().face.corners)[1] - 0.5) < 0.01);
  });
});
