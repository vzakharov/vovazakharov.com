import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  attemptsOf,
  misshown,
  noneSurvived,
  passedOver,
  verdictKey,
} from './webgpu-verdict.ts';

const [vulkan, swiftshader] = [
  '--use-angle=vulkan',
  '--use-angle=swiftshader',
] as const;
const chrome = { binary: '/a/chrome', version: 'Chrome/158' };
const failures = [
  { ...chrome, angle: vulkan, failure: 'blank' },
  { ...chrome, angle: swiftshader, failure: 'device lost' },
  { binary: '/b/shell', angle: vulkan, failure: 'exited before listening' },
];

describe('attemptsOf', () => {
  it('tries every backend of a browser before the next browser', () => {
    assert.deepEqual(attemptsOf(['/a', '/b']), [
      { binary: '/a', angle: vulkan },
      { binary: '/a', angle: swiftshader },
      { binary: '/b', angle: vulkan },
      { binary: '/b', angle: swiftshader },
    ]);
  });
});

describe('misshown', () => {
  it('takes the painted colour, a little off included', () => {
    assert.equal(misshown([204, 51, 102]), undefined);
    assert.equal(misshown([190, 60, 110]), undefined);
  });

  it('refuses every blank, saying what was seen', () => {
    for (const blank of [0, 128, 255]) {
      assert.match(
        misshown([blank, blank, blank]) ?? '',
        new RegExp(
          String.raw`is rgb\(${blank}, ${blank}, ${blank}\) in a screenshot`,
        ),
      );
    }
  });
});

describe('noneSurvived', () => {
  it('names every attempt, its version and its failure, then the way out', () => {
    const message = noneSurvived(failures, undefined);
    assert.match(message, /\/a\/chrome \(Chrome\/158, \S+vulkan\): blank/);
    assert.match(message, /\(Chrome\/158, \S+swiftshader\): device lost/);
    assert.match(message, /\/b\/shell \(version unknown, \S+\): exited/);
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
    version: 'HeadlessChrome/151',
    angle: swiftshader,
  };

  it('names the given browser, why it failed, and the one used instead', () => {
    assert.equal(
      passedOver('/a/chrome', failures, winner),
      'PUPPETEER_EXECUTABLE_PATH=/a/chrome cannot show WebGPU ' +
        '(--use-angle=vulkan: blank; --use-angle=swiftshader: device lost); ' +
        'using /c/shell (HeadlessChrome/151, --use-angle=swiftshader) instead.',
    );
  });

  it('is silent when nothing was given or the given browser won', () => {
    assert.equal(passedOver(undefined, failures, winner), undefined);
    assert.equal(passedOver('/c/shell', [], winner), undefined);
    const itsOther = { ...winner, angle: vulkan, failure: 'blank' };
    assert.equal(passedOver('/c/shell', [itsOther], winner), undefined);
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
