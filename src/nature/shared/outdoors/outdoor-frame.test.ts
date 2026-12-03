import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OUTDOOR_FRAME,
  OUTDOOR_FRAME_FLOATS,
  packOutdoorFrame,
} from './outdoor-frame';

describe('packOutdoorFrame', () => {
  it('lays the block out as the struct declares it', () => {
    const data = packOutdoorFrame({
      viewProjection: new Float32Array(16).fill(1),
      inverse: new Float32Array(16).fill(2),
      eye: [3, 4, 5],
      sun: [6, 7, 8],
      seconds: 9,
      hour: 10,
      width: 11,
      height: 12,
    });
    assert.equal(data.length, OUTDOOR_FRAME_FLOATS);
    assert.deepEqual(
      [...data.subarray(32)],
      [3, 4, 5, 1, 6, 7, 8, 0, 9, 10, 11, 12],
    );
    assert.deepEqual([data[0], data[15], data[16], data[31]], [1, 1, 2, 2]);
    const members = [...OUTDOOR_FRAME.listing.matchAll(/^ {2}(\w+): /gm)].map(
      ([, name]) => name,
    );
    assert.deepEqual(members, [
      'viewProjection',
      'inverse',
      'eye',
      'sun',
      'clock',
    ]);
  });
});
