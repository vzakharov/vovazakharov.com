import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Walls } from '@/cube/entities/world';

import type { Cue } from './cue';
import type { InHand } from './match';
import { flightOf, letGoOf, type Thrown, thrownAfter } from './thrown';

const FRAME = 1 / 60;

const lit: InHand = {
  box: '4/1/1',
  next: null,
  state: 'lit',
  stateFor: 2,
  caughtFor: 2,
  burnt: 0.3,
  flickedFor: 0.25,
  handsUp: 1,
  away: false,
};

const standing = {
  n: 3,
  x: 1n,
  y: 2n,
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
};

const walled = (isOpen: boolean): Walls => ({
  isOpenEast: () => isOpen,
  isOpenSouth: () => isOpen,
});

/** Every frame of `thrown` until it is gone, and what it cued on the way. */
function flown(thrown: Thrown): { frames: Thrown[]; cues: Cue[] } {
  const frames: Thrown[] = [];
  const cues: Cue[] = [];
  let now: Thrown | null = thrown;
  while (now !== null) {
    assert.ok(frames.length < 1000, 'never gone');
    frames.push(now);
    const next = thrownAfter(now, FRAME);
    cues.push(...next.cues);
    now = next.thrown;
  }
  return { frames, cues };
}

describe('letGoOf', () => {
  it('has it come down ahead and to the right', () => {
    const { landing, plunging } = letGoOf(lit, standing, walled(true), null);
    assert.ok(
      landing.u > 1 && landing.v > 0.6,
      'in the next room, in this one’s frame',
    );
    assert.equal(plunging, false);
  });

  it('has it come down the nearer the lower its thrower looks', () => {
    const [level, low, straightDown] = [0, -0.4, -1.5].map(
      (elevation) =>
        letGoOf(lit, { ...standing, elevation }, walled(true), null).landing.u,
    );
    assert.ok(level !== undefined && low !== undefined);
    assert.ok(straightDown !== undefined);
    assert.ok(level > low && low >= straightDown && straightDown > 0.7);
  });

  it('keeps it clear of the walls', () => {
    for (let turn = 0; turn < 16; turn += 1) {
      const from = { ...standing, u: 0.2, yaw: (turn * Math.PI) / 8 };
      const { landing } = letGoOf(lit, from, walled(false), null);
      for (const w of [landing.u, landing.v]) assert.ok(w > 0.05 && w < 0.95);
    }
  });

  it('plunges it out of the cube, and into a hole', () => {
    const out = { ...standing, x: 0n, yaw: Math.PI };
    assert.ok(letGoOf(lit, out, walled(true), null).plunging);
    const over = { ...standing, u: 0.2, v: 0.59 };
    const hole = { qx: 1, qy: 1 } as const;
    assert.ok(letGoOf(lit, over, walled(true), hole).plunging);
    assert.ok(!letGoOf(lit, over, walled(true), null).plunging);
  });
});

describe('thrownAfter', () => {
  it('lands once, and lies a second or two before it is gone', () => {
    const { frames, cues } = flown(letGoOf(lit, standing, walled(true), null));
    assert.deepEqual(cues, [{ cue: 'match', does: 'lands' }]);
    const lying = frames.filter((thrown) => {
      const { downFor, leftFor } = flightOf(thrown);
      return downFor > 0 && leftFor > 0;
    });
    assert.ok(lying.length * FRAME > 1 && lying.length * FRAME < 2);
  });

  it('is nothing where nothing is thrown', () => {
    assert.deepEqual(thrownAfter(null, FRAME), { thrown: null, cues: [] });
  });
});
