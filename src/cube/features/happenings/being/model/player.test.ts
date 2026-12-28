import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cross,
  dot,
  minus,
  type Quad,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { badgeOf, playerAt, type SomePlayer } from './player';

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
