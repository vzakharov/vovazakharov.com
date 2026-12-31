import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FRAME_CHARACTERS,
  framesOf,
  MOST_FRAMES,
  talkingSchema,
} from '@/cube/shared/backend-protocol';

import type { Heard } from '../../listening';
import { packedMouth, unpackedMouth } from './packing';

const FRAME: Heard = {
  f1: 640,
  f2: 1720,
  f3: 2500,
  damp: 3,
  voicing: 0.4,
  hiss: 0.02,
  hissCentre: 5200,
  hissWidth: 2100,
  semitones: -4.5,
};

describe('the numbers of a mouth on the wire', () => {
  it('come back within a step of what they were', () => {
    const [back] = unpackedMouth(packedMouth([FRAME]));
    assert.ok(back !== undefined);
    assert.ok(Math.abs(back.f1 - FRAME.f1) < 2);
    assert.ok(Math.abs(back.f2 - FRAME.f2) < 5);
    assert.ok(Math.abs(back.semitones - FRAME.semitones) < 0.1);
    assert.ok(Math.abs(back.voicing - FRAME.voicing) < 0.005);
    assert.ok(Math.abs(back.hiss - FRAME.hiss) < 0.002);
    assert.equal(back.breath, 0);
  });

  it('are a fixed length a frame, whole messages of which the world takes', () => {
    const mouth = packedMouth(Array.from({ length: MOST_FRAMES }, () => FRAME));
    assert.equal(mouth.length, MOST_FRAMES * FRAME_CHARACTERS);
    const said = { talk: 'signs', signs: [], sound: { at: 0, mouth } };
    assert.ok(talkingSchema.safeParse(said).success);
    assert.equal(framesOf(said.sound), MOST_FRAMES);
    assert.equal(unpackedMouth(mouth).length, MOST_FRAMES);
    for (const wrong of [
      mouth.slice(1),
      `${mouth}${packedMouth([FRAME])}`,
      '',
    ]) {
      const sound = { at: 0, mouth: wrong };
      assert.ok(!talkingSchema.safeParse({ ...said, sound }).success);
    }
  });

  it('stay in range whatever was heard', () => {
    const [wild] = unpackedMouth(
      packedMouth([
        { ...FRAME, f1: -Infinity, f2: 1e9, voicing: -1, hiss: 50 },
      ]),
    );
    assert.ok(wild !== undefined);
    assert.deepEqual(
      [wild.f1, wild.f2, wild.voicing, wild.hiss],
      [150, 2800, 0, 4],
    );
  });
});
