/**
 * The graph's checks on invented graphs, since the real one has neither several
 * parents nor a diamond.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ancestors,
  descendants,
  directoryMismatches,
  insignificantApps,
  loadGraph,
  overdueWaits,
  parseGraph,
  subSlicePath,
} from './masd-graph.ts';

// base ← left, right ← both: a diamond, `both` having two parents.
const DIAMOND = parseGraph({
  base: [],
  left: ['base'],
  right: ['base'],
  both: ['left', 'right'],
});

describe('parseGraph', () => {
  it('accepts the real graph', () => {
    assert.ok(loadGraph().has('kernel'));
  });

  it('refuses a parent declared below its child', () => {
    assert.throws(
      () => parseGraph({ child: ['parent'], parent: [] }),
      /child is declared above its parent/,
    );
  });

  it('refuses a cycle, which needs a parent declared late', () => {
    assert.throws(() => parseGraph({ a: ['b'], b: ['a'] }), /declared above/);
  });

  it('refuses an app naming itself', () => {
    assert.throws(() => parseGraph({ a: ['a'] }), /declared above/);
  });

  it('refuses a parent that is no app', () => {
    assert.throws(() => parseGraph({ a: ['ghost'] }), /ghost, which is no app/);
  });

  it('refuses a parent named twice', () => {
    assert.throws(
      () => parseGraph({ a: [], b: ['a', 'a'] }),
      /names a parent twice/,
    );
  });

  it('refuses an app name that is not kebab-case', () => {
    assert.throws(() => parseGraph({ Kernel: [] }));
    assert.throws(() => parseGraph({ '1': [] }));
  });
});

describe('ancestors and descendants', () => {
  it('follow every parent, through a diamond once', () => {
    assert.deepEqual([...ancestors(DIAMOND, 'both')].toSorted(), [
      'base',
      'left',
      'right',
    ]);
    assert.deepEqual([...ancestors(DIAMOND, 'base')], []);
  });

  it('are each other’s inverse', () => {
    assert.deepEqual([...descendants(DIAMOND, 'base')].toSorted(), [
      'both',
      'left',
      'right',
    ]);
    assert.deepEqual([...descendants(DIAMOND, 'left')], ['both']);
  });
});

describe('insignificantApps', () => {
  const NOW = new Date('2026-11-11T12:00:00Z');
  const LEFT_WAITS = {
    left: { child: 'a second', since: '2026-11-10T12:00:00Z' },
  };

  it('flags an app with one child and nothing mounted', () => {
    assert.deepEqual(insignificantApps(DIAMOND, new Set(), NOW, {}), [
      'left',
      'right',
    ]);
  });

  it('spares one a router mounts', () => {
    assert.deepEqual(insignificantApps(DIAMOND, new Set(['left']), NOW, {}), [
      'right',
    ]);
  });

  it('spares one waiting under a yes less than a week old', () => {
    assert.deepEqual(insignificantApps(DIAMOND, new Set(), NOW, LEFT_WAITS), [
      'right',
    ]);
  });

  it('flags a wait again once its yes is over a week old', () => {
    const later = new Date('2026-11-17T12:00:01Z');
    assert.deepEqual(insignificantApps(DIAMOND, new Set(), later, LEFT_WAITS), [
      'left',
      'right',
    ]);
    assert.deepEqual([...overdueWaits(later, LEFT_WAITS).keys()], ['left']);
    assert.deepEqual([...overdueWaits(NOW, LEFT_WAITS).keys()], []);
  });

  it('spares the real graph’s abstract apps', () => {
    assert.deepEqual(
      insignificantApps(
        loadGraph(),
        new Set([
          'shell',
          'vova',
          'music',
          'mushrooms',
          'island',
          'arcade',
          'cube',
          'cube-backend',
          'rental',
          'hide-and-seek',
          'clip',
          'tsim-demo',
          'bible',
          'basilisk',
          'maya',
        ]),
        new Date(),
      ),
      [],
    );
  });
});

describe('directoryMismatches', () => {
  it('names an app without a directory and a directory without an app', () => {
    assert.deepEqual(
      directoryMismatches(DIAMOND, ['base', 'left', 'right', 'x']),
      [
        'masd: both is in the graph but has no directory',
        'masd: src/x is not in the graph',
      ],
    );
  });
});

describe('subSlicePath', () => {
  it('reads the folders before the first segment as nested sub-slices', () => {
    assert.deepEqual(subSlicePath(['prose', 'inner', 'ui']), [
      'prose',
      'prose/inner',
    ]);
  });

  it('counts a sub-slice’s root files as inside it', () => {
    assert.deepEqual(subSlicePath(['prose']), ['prose']);
  });

  it('reads a folder inside a segment as part of that segment', () => {
    assert.deepEqual(subSlicePath(['ui', 'backdrop']), []);
    assert.deepEqual(subSlicePath(['config', 'i18n', 'messages']), []);
  });
});
