import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  opens,
  type Pose,
  roomAt,
  stepped,
  STEPS,
} from '@/cube/entities/world';
import { EYE_HEIGHT, plantedWalls } from '@/cube/features/player';
import type { Talk } from '@/cube/features/talk';

import { type Bubble, bubbleSeen, bubblesUp } from './bubbles';
import { moved, visitorAt } from './visitors';

const TALK: Talk = [
  {
    shownFrom: 0,
    signs: [{ sign: 2, at: 0, high: 0, loud: 1 }],
    spoke: 0,
    hushed: null,
  },
];

/** Somebody at the middle of a room who faces west, and says something. */
const ROOM = '9/5/5';
const TALKER = visitorAt({
  room: ROOM,
  u: 0.5,
  v: 0.5,
  yaw: Math.PI,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
});

const up = (talks: ReadonlyMap<string, Talk>, badge?: string): Bubble[] =>
  bubblesUp(new Map([['a', moved(undefined, TALKER, 0, { badge })]]), talks, 0);

const BUBBLES = up(new Map([['a', TALK]]), 'Ro Tik').map((bubble) => bubble);

/** An eye at `u`, `v` of the talker's room, looking `turned` from their face. */
const eyeAt = (u: number, v: number, turned = 0): Pose => ({
  ...roomAt(ROOM),
  u,
  v,
  yaw: Math.atan2(TALKER.v - v, TALKER.u - u) + turned,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  elevation: 0,
});

describe('bubblesUp', () => {
  it('has the bubble of whoever talks, by their badge', () => {
    assert.deepEqual(
      BUBBLES.map(({ badge }) => badge),
      ['Ro Tik'],
    );
    assert.deepEqual(up(new Map(), 'Ro Tik'), []);
    assert.deepEqual(up(new Map([['a', TALK]])), []);
  });
});

describe('bubbleSeen', () => {
  it('is the bubble of whoever is looked in the face, before them or behind', () => {
    for (const [u, v] of [
      [0.25, 0.5],
      [0.12, 0.6],
      [0.8, 0.45],
    ] as const) {
      assert.equal(bubbleSeen(eyeAt(u, v), BUBBLES)?.badge, 'Ro Tik');
    }
  });

  it('is nobody’s to an eye that looks elsewhere', () => {
    for (const turned of [0.9, -0.9, Math.PI]) {
      assert.equal(bubbleSeen(eyeAt(0.25, 0.5, turned), BUBBLES), null);
    }
  });

  it('is the one looked at nearest to straight, of two', () => {
    const [bubble] = BUBBLES;
    assert.ok(bubble);
    const { at } = bubble;
    const other = {
      ...bubble,
      badge: 'other',
      at: [at[0], at[1], 0.2],
    } as const;
    const eye = eyeAt(0.25, 0.5);
    assert.equal(bubbleSeen(eye, [other, bubble])?.badge, 'Ro Tik');
    const turned = Math.atan2(0.2 - 0.5, 0.25);
    assert.equal(
      bubbleSeen({ ...eye, yaw: turned }, [bubble, other])?.badge,
      'other',
    );
  });

  it('is not seen through a wall', () => {
    const room = roomAt(ROOM);
    const shut = STEPS.find((step) => !opens(plantedWalls, room, step));
    assert.ok(shut, 'the room has a wall');
    const [east, south] = shut;
    const beyond = {
      ...eyeAt(0.5 - 0.2 * east, 0.5 - 0.2 * south),
      ...stepped(room, shut),
      yaw: Math.atan2(-south, -east),
    };
    assert.equal(bubbleSeen(beyond, BUBBLES), null);
  });
});
