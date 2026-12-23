import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Loop, whole } from '../../dsp';
import {
  assertAllDiffer,
  assertAudible,
  brightness,
  peak,
} from '../../dsp/index.test-only';
import { paperFire, waterOnBody, waterOnTile } from './loops';
import { hiss, ignition, stinger } from './shots';

const RATE = 32_000;
const SHOTS = [ignition, hiss, stinger];

const loops = () =>
  [paperFire, waterOnTile, waterOnBody].map((make) => make(3, RATE));

/** The jump from a loop's last sample to its first against its usual ones. */
function seamOf({ samples }: Loop): number {
  const jumps = samples.map((sample, n) =>
    Math.abs(sample - (samples.at(n - 1) ?? 0)),
  );
  const seam = jumps[0] ?? 0;
  return seam / (jumps.toSorted().at(Math.floor(0.999 * jumps.length)) ?? 1);
}

describe('a body’s sounds', () => {
  it('are heard, never clip, and are the same from one seed', () => {
    const sounds = [
      ...loops().map((loop) => whole(loop).samples),
      ...SHOTS.map((make) => make(3, RATE)),
    ];
    for (const sound of sounds) assertAudible(sound);
    assertAllDiffer(sounds);
    assert.deepEqual(hiss(3, RATE), hiss(3, RATE));
  });

  it('go round with no click at the seam', () => {
    for (const loop of loops()) assert.ok(seamOf(whole(loop)) <= 1);
  });

  it('fall duller on somebody than on the tiles', () => {
    const [, tile, body] = loops().map((loop) => whole(loop).samples);
    assert.ok(tile !== undefined && body !== undefined);
    assert.ok(brightness(body, 2000) < 0.7 * brightness(tile, 2000));
  });

  it('strike with the face within a few thousandths of a second', () => {
    const struck = stinger(3, RATE);
    assert.ok(peak(struck.subarray(0, 0.02 * RATE)) > 0.7 * peak(struck));
  });
});
