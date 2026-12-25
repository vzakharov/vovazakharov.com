import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';

import { meanLight } from './screen-light';

describe('the light of a glass', () => {
  it('is none from a dark one and all of it from a white one', () => {
    const glass = blankGlass();
    glass.pixels.fill(0);
    assert.deepEqual(meanLight(glass), [0, 0, 0]);
    glass.pixels.fill(255);
    for (const part of meanLight(glass)) assert.ok(Math.abs(part - 1) < 1e-6);
  });

  it('has the colour of its picture', () => {
    const glass = blankGlass();
    for (let at = 0; at < glass.pixels.length; at += 4) {
      glass.pixels.set([255, at % 8 === 0 ? 255 : 0, 0, 255], at);
    }
    const [r, g, b] = meanLight(glass);
    assert.ok(Math.abs(r - 1) < 1e-6);
    assert.ok(Math.abs(g - 0.5) < 0.05);
    assert.equal(b, 0);
  });
});
