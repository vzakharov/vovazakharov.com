import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { freshBrowser, pageOf } from '@/cube/shared/keeping/index.test-only';

import type { Talker } from '../../../others';
import { naming } from './naming';

const [ANNA, BORIS] = ['Ro Tik', 'Lor Tadwen'];

const talker = (badge: string, loudness = 0.5, isFaced = false): Talker => ({
  badge,
  loudness,
  isFaced,
});

/** A page's naming, asked every tenth of a second for `seconds` of `talkers`; answers as `says name`. */
async function page() {
  const keeping = await pageOf(null);
  const { told, turn } = naming(keeping);
  let ticks = 0;
  const last = (talkers: readonly Talker[], seconds = 0.1) => {
    let line = null;
    for (let i = 0; i < Math.round(seconds * 10); i += 1) {
      ticks += 1;
      line = told(talkers, ticks / 10);
    }
    return line;
  };
  const says = (...asked: Parameters<typeof last>): string => {
    const line = last(...asked);
    return line === null ? '' : [line.says, line.whose].join(' ').trim();
  };
  return { keeping, turn, last, says };
}

beforeEach(() => {
  freshBrowser();
});

describe('whom a press would mute', () => {
  it('is whoever is heard, but not too faintly', async () => {
    const { says } = await page();
    assert.equal(says([]), '');
    assert.equal(says([talker(ANNA, 0.01)]), '');
    assert.equal(says([talker(ANNA, 0.2)]), `talks ${ANNA}`);
  });

  it('is the loudest, or whoever is looked at', async () => {
    const { says } = await page();
    const both = [talker(ANNA, 0.2), talker(BORIS, 0.6)];
    assert.equal(says(both), `talks ${BORIS}`);
    const looking = [talker(ANNA, 0.2, true), talker(BORIS, 0.6)];
    assert.equal(says(looking, 2), `talks ${ANNA}`);
  });

  it('does not change under a finger, nor for somebody hardly louder', async () => {
    const { says } = await page();
    assert.equal(says([talker(ANNA, 0.3)]), `talks ${ANNA}`);
    const louder = [talker(ANNA, 0.3), talker(BORIS, 0.8)];
    assert.equal(says(louder, 1), `talks ${ANNA}`);
    assert.equal(says(louder, 1), `talks ${BORIS}`);
    const even = [talker(ANNA, 0.9), talker(BORIS, 0.8)];
    assert.equal(says(even, 5), `talks ${BORIS}`);
  });

  it('is still there for a moment once they have let their key go', async () => {
    const { says } = await page();
    says([talker(ANNA)], 3);
    assert.equal(says([], 2), `talks ${ANNA}`);
    assert.equal(says([], 1), '');
  });
});

describe('a press', () => {
  it('mutes the one named, for good, and undoes it if pressed again', async () => {
    const { keeping, turn, says } = await page();
    says([talker(ANNA)]);
    turn('named');
    assert.ok(!keeping.hears(ANNA));
    assert.equal(says([talker(ANNA)]), `undo ${ANNA}`);
    turn('named');
    assert.ok(keeping.hears(ANNA));
    assert.equal(says([talker(ANNA)]), `talks ${ANNA}`);
    turn('named');
    assert.equal(says([talker(ANNA)], 4), `undo ${ANNA}`);
    assert.equal(says([talker(ANNA)], 2), '');
    turn('named');
    assert.ok(!keeping.hears(ANNA));
  });

  it('unmutes whoever is looked at', async () => {
    const { keeping, turn, says } = await page();
    keeping.hear(ANNA, false);
    assert.equal(says([talker(ANNA)]), '');
    assert.equal(says([talker(ANNA, 0.5, true)]), `muted ${ANNA}`);
    turn('named');
    assert.equal(says([talker(ANNA, 0.5, true)]), `talks ${ANNA}`);
  });

  it('can be undone till somebody else is looked at', async () => {
    const { keeping, turn, says } = await page();
    says([talker(ANNA)]);
    turn('named');
    const both = [talker(ANNA), talker(BORIS)];
    assert.equal(says(both, 3), `undo ${ANNA}`);
    const looking = [talker(ANNA), talker(BORIS, 0.5, true)];
    assert.equal(says(looking), `talks ${BORIS}`);
    turn('named');
    assert.ok(!keeping.hears(BORIS) && !keeping.hears(ANNA));
  });

  it('does nothing where nobody is named', async () => {
    const { keeping, turn, says } = await page();
    turn('named');
    assert.equal(says([]), '');
    assert.ok(keeping.hears(ANNA));
  });
});

describe('a press held', () => {
  it('mutes everybody, and has them back as they were', async () => {
    const { keeping, turn, says } = await page();
    keeping.hear(ANNA, false);
    turn('everybody');
    assert.ok(!keeping.hears(BORIS));
    assert.equal(says([talker(BORIS)], 4), 'nobody');
    assert.equal(says([talker(BORIS)], 2), '');
    assert.equal(says([talker(BORIS, 0.5, true)]), 'nobody');
    turn('named');
    assert.equal(keeping.isOn('voices'), false);
    turn('everybody');
    assert.ok(keeping.hears(BORIS) && !keeping.hears(ANNA));
    assert.equal(says([talker(BORIS)]), 'everybody');
    assert.equal(says([talker(BORIS)], 6), `talks ${BORIS}`);
  });
});

describe('the line', () => {
  it('is short once it has been read in full three times', async () => {
    const { last } = await page();
    const briefs = Array.from({ length: 5 }, () => {
      const line = last([talker(ANNA)], 3);
      last([], 3);
      return line?.isBrief;
    });
    assert.deepEqual(briefs, [false, false, false, true, true]);
  });

  it('is one object until it says something else', async () => {
    const { last } = await page();
    const line = last([talker(ANNA, 0.5)]);
    assert.equal(last([talker(ANNA, 0.4)]), line);
  });
});
