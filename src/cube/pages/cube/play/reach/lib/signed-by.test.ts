import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import {
  boughtFirst,
  type Pose,
  type Room,
  roomKey,
  type Sign,
  stepped,
  STEPS,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { signedBy, signFrom } from './signed-by';

const SIGN: Sign = {
  at: { u: 0.16, v: 1 },
  facing: { u: 0, v: -1 },
  onPost: false,
  kind: 'for-sale',
};

const at = (room: Room, u: number, v: number): Pose => ({
  ...room,
  u,
  v,
  eyeAbove: 0.32,
  scale: 1,
  yaw: 0,
  elevation: 0,
});

const rooms = Array.from({ length: 1024 }, (_, index) => ({
  n: 9,
  x: BigInt(60 + (index % 32)),
  y: BigInt(60 + Math.floor(index / 32)),
}));

/** A signed room, and the square beside it whose north-west corner it has. */
const [found] = rooms.flatMap((square) =>
  plantedWalls.slants
    .cutsOf(square)
    .flatMap(({ corner, beyond }) =>
      corner === 2 && beyond !== null ? [{ square, room: beyond }] : [],
    ),
);
assert.ok(found !== undefined);
const { square, room } = found;
/** The other room beside that corner. */
const across = [STEPS[2], STEPS[3]]
  .map((step) => stepped(square, step))
  .find((beside) => roomKey(beside) !== roomKey(room));
assert.ok(across !== undefined);
const signs = {
  ...pick(plantedWalls, 'slants'),
  signOf: (one: Room) => (roomKey(one) === roomKey(room) ? SIGN : null),
};

describe('the sign of the room underfoot', () => {
  it('is the square’s own where the body is in its room', () => {
    const pose = at(room, 0.5, 0.5);
    assert.deepEqual(signedBy(pose, signs), { room, sign: SIGN });
    assert.deepEqual(signFrom(pose, signs), SIGN);
    assert.equal(signedBy(at(square, 0.5, 0.5), signs), null);
  });

  it('past a slanted wall is that of the room that has the corner, where it hangs from the square the body is in', () => {
    const pose = at(square, 0.1, 0.1);
    assert.deepEqual(signedBy(pose, signs), { room, sign: SIGN });
    const sign = signFrom(pose, signs);
    assert.ok(sign !== null);
    const [east, south] = [
      Number(room.x - square.x),
      Number(room.y - square.y),
    ];
    assert.equal(Math.abs(east) + Math.abs(south), 1);
    assert.deepEqual(sign, {
      ...SIGN,
      at: { u: SIGN.at.u + east, v: SIGN.at.v + south },
    });
  });

  it('is another’s where the room across the corner was bought first', () => {
    const slants = boughtFirst(plantedWalls.slants, (key) =>
      key === roomKey(across) ? 1 : Infinity,
    );
    const pose = at(square, 0.1, 0.1);
    assert.equal(signedBy(pose, { ...signs, slants }), null);
  });
});
