import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { noneSurvived, verdictKey } from './webgpu-verdict.ts';

describe('noneSurvived', () => {
  it('names every candidate, its version and its failure, then the way out', () => {
    const message = noneSurvived([
      { binary: '/a/chrome', version: 'Chrome/158', failure: 'device lost' },
      { binary: '/b/shell', failure: 'exited before listening' },
    ]);
    assert.match(message, /\/a\/chrome \(Chrome\/158\): device lost/);
    assert.match(message, /\/b\/shell \(version unknown\): exited/);
    assert.match(message, /PUPPETEER_EXECUTABLE_PATH/);
  });

  it('says so when there was nothing to try', () => {
    assert.match(noneSurvived([]), /no candidate found on disk/);
  });
});

describe('verdictKey', () => {
  it('tells apart different candidates and different flags', () => {
    const base = verdictKey(['/a', '/b'], ['--x']);
    assert.equal(base, verdictKey(['/a', '/b'], ['--x']));
    assert.notEqual(base, verdictKey(['/b', '/a'], ['--x']));
    assert.notEqual(base, verdictKey(['/a', '/b'], ['--y']));
  });
});
