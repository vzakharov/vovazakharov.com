import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '@/sound/shared/signal';

import { type Loop, whole } from '../../dsp';
import {
  assertAllDiffer,
  assertAudible,
  brightness,
} from '../../dsp/index.test-only';
import { matchFlame, paperFire, waterOnBody, waterOnTile } from './loops';
import { burntDown, hiss, ignition, stinger } from './shots';

const RATE = 32_000;
const SHOTS = [ignition, hiss, stinger, burntDown];

const loops = () =>
  [paperFire, waterOnTile, waterOnBody, matchFlame].map((make) =>
    make(3, RATE),
  );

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
      ...SHOTS.map((make) => whole(make(3, RATE)).samples),
    ];
    for (const sound of sounds) assertAudible(sound);
    assertAllDiffer(sounds);
    assert.deepEqual(
      whole(hiss(3, RATE)).samples,
      whole(hiss(3, RATE)).samples,
    );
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
    const struck = whole(stinger(3, RATE)).samples;
    assert.ok(peakOf(struck.subarray(0, 0.02 * RATE)) > 0.7 * peakOf(struck));
  });
});
