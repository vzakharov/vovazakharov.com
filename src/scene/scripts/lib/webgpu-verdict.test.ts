import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ANGLES,
  launchesOf,
  noneSurvived,
  passedOver,
  type Tried,
  verdictKey,
} from './webgpu-verdict.ts';

const failures: Tried[] = [
  {
    binary: '/a/chrome',
    angle: 'vulkan',
    version: 'Chrome/158',
    failure: 'device lost',
  },
  {
    binary: '/b/shell',
    angle: 'swiftshader',
    failure: 'exited before listening',
  },
];

describe('noneSurvived', () => {
  it('names every candidate, its version, its backend and its failure, then the way out', () => {
    const message = noneSurvived(failures, undefined);
    assert.match(
      message,
      /\/a\/chrome \(Chrome\/158, ANGLE on vulkan\): device lost/,
    );
    assert.match(
      message,
      /\/b\/shell \(version unknown, ANGLE on swiftshader\): exited/,
    );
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
  const winner = {
    binary: '/c/shell',
    angle: 'vulkan',
    version: 'HeadlessChrome/151',
  } as const;

  it('names the given browser, why it failed, and the one used instead', () => {
    assert.equal(
      passedOver('/a/chrome', failures, winner),
      'PUPPETEER_EXECUTABLE_PATH=/a/chrome (Chrome/158, ANGLE on vulkan) ' +
        'cannot draw WebGPU (device lost); using /c/shell ' +
        '(HeadlessChrome/151, ANGLE on vulkan) instead.',
    );
  });

  it('is silent when nothing was given or the given browser won', () => {
    assert.equal(passedOver(undefined, failures, winner), undefined);
    assert.equal(passedOver('/c/shell', [], winner), undefined);
  });

  it('is silent when the given browser won on its second backend', () => {
    assert.equal(
      passedOver('/a/chrome', failures, {
        ...winner,
        binary: '/a/chrome',
        angle: 'swiftshader',
      }),
      undefined,
    );
  });
});

describe('launchesOf', () => {
  it('tries a browser on every backend before the next browser', () => {
    assert.deepEqual(
      launchesOf(['/a', '/b']).map(({ binary }) => binary),
      [...ANGLES.map(() => '/a'), ...ANGLES.map(() => '/b')],
    );
  });
});

describe('verdictKey', () => {
  it('tells apart different candidates and different flags', () => {
    const [ab, ba] = [launchesOf(['/a', '/b']), launchesOf(['/b', '/a'])];
    const base = verdictKey(ab, ['--x']);
    assert.equal(base, verdictKey(launchesOf(['/a', '/b']), ['--x']));
    assert.notEqual(base, verdictKey(ba, ['--x']));
    assert.notEqual(base, verdictKey(ab, ['--y']));
  });
});
