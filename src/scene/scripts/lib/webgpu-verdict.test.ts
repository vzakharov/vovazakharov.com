import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { noneSurvived, passedOver, verdictKey } from './webgpu-verdict.ts';

const failures = [
  { binary: '/a/chrome', version: 'Chrome/158', failure: 'device lost' },
  { binary: '/b/shell', failure: 'exited before listening' },
];

describe('noneSurvived', () => {
  it('names every candidate, its version and its failure, then the way out', () => {
    const message = noneSurvived(failures, undefined);
    assert.match(message, /\/a\/chrome \(Chrome\/158\): device lost/);
    assert.match(message, /\/b\/shell \(version unknown\): exited/);
    assert.match(message, /PUPPETEER_EXECUTABLE_PATH/);
  });

  it('offers no way out through the variable when it was already set', () => {
    assert.doesNotMatch(
      noneSurvived(failures, '/a/chrome'),
      /PUPPETEER_EXECUTABLE_PATH/,
    );
  });

  it('says so when there was nothing to try', () => {
    assert.match(noneSurvived([], undefined), /no candidate found on disk/);
  });
});

describe('passedOver', () => {
  const winner = { binary: '/c/shell', version: 'HeadlessChrome/151' };

  it('names the given browser, why it failed, and the one used instead', () => {
    assert.equal(
      passedOver('/a/chrome', failures, winner),
      'PUPPETEER_EXECUTABLE_PATH=/a/chrome (Chrome/158) cannot draw WebGPU ' +
        '(device lost); using /c/shell (HeadlessChrome/151) instead.',
    );
  });

  it('is silent when nothing was given or the given browser won', () => {
    assert.equal(passedOver(undefined, failures, winner), undefined);
    assert.equal(passedOver('/c/shell', [], winner), undefined);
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
