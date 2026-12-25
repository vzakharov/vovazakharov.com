import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
<<<<<<< HEAD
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
=======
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
>>>>>>> origin/main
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
<<<<<<< HEAD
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
=======
  it('names every attempt, its version and its failure, then the way out', () => {
    const message = noneSurvived(failures, undefined);
    assert.match(message, /\/a\/chrome \(Chrome\/158, \S+vulkan\): blank/);
    assert.match(message, /\(Chrome\/158, \S+swiftshader\): device lost/);
    assert.match(message, /\/b\/shell \(version unknown, \S+\): exited/);
>>>>>>> origin/main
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
<<<<<<< HEAD
    angle: 'vulkan',
    version: 'HeadlessChrome/151',
  } as const;
=======
    version: 'HeadlessChrome/151',
    angle: swiftshader,
  };
>>>>>>> origin/main

  it('names the given browser, why it failed, and the one used instead', () => {
    assert.equal(
      passedOver('/a/chrome', failures, winner),
<<<<<<< HEAD
      'PUPPETEER_EXECUTABLE_PATH=/a/chrome (Chrome/158, ANGLE on vulkan) ' +
        'cannot draw WebGPU (device lost); using /c/shell ' +
        '(HeadlessChrome/151, ANGLE on vulkan) instead.',
=======
      'PUPPETEER_EXECUTABLE_PATH=/a/chrome cannot show WebGPU ' +
        '(--use-angle=vulkan: blank; --use-angle=swiftshader: device lost); ' +
        'using /c/shell (HeadlessChrome/151, --use-angle=swiftshader) instead.',
>>>>>>> origin/main
    );
  });

  it('is silent when nothing was given or the given browser won', () => {
    assert.equal(passedOver(undefined, failures, winner), undefined);
    assert.equal(passedOver('/c/shell', [], winner), undefined);
    const itsOther = { ...winner, angle: vulkan, failure: 'blank' };
    assert.equal(passedOver('/c/shell', [itsOther], winner), undefined);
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
