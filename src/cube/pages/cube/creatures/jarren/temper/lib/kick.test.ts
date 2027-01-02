import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { seconds } from '../../../scene/index.test-only';
import { type Bearing, HER_PIXEL, STOOD, TRAINER_DEEP } from '../../figure';
import {
  atKick,
  KICK_LANDS,
  KICK_REACH,
  KICK_TAKES,
  kickHeard,
  kicking,
} from './kick';

const HIGH = 0.1;

/** How far the sole of the foot she kicks with is before her, in room sides. */
const soleOut = ({ rightAhead }: Bearing): number =>
  (rightAhead + TRAINER_DEEP) * HER_PIXEL;

describe('a kick', () => {
  it('begins and ends with her as she stands', () => {
    for (const into of [0, KICK_TAKES]) {
      for (const [part, by] of Object.entries(kicking(into, HIGH))) {
        const stood = { ...STOOD }[part];
        assert.ok(stood !== undefined && Math.abs(by - stood) < 0.01, part);
      }
    }
  });

  it('has her foot on the thing when it lands, never in it, and back at first', () => {
    const outs = seconds(0, KICK_TAKES, 0.01).map((into) =>
      soleOut(kicking(into, HIGH)),
    );
    assert.ok(Math.max(...outs) <= KICK_REACH);
    assert.ok(Math.min(...outs) < 0);
    const landed = soleOut(kicking(KICK_LANDS, HIGH));
    assert.ok(KICK_REACH - landed < 0.003, String(landed));
    assert.ok(Math.abs(soleOut(atKick(HIGH)) - landed) < 1e-9);
  });

  it('puts her foot as much higher as it is aimed', () => {
    const [low, high] = [atKick(0.04), atKick(0.13)];
    const by = (high.rightUp - low.rightUp) * HER_PIXEL;
    assert.ok(Math.abs(by - 0.09) < 1e-9);
  });

  it('is heard of what is kicked as it lands', () => {
    const heard = kickHeard(50, ['clang', 0.9]);
    assert.deepEqual(
      heard.filter(([cue]) => cue === 'clang'),
      [['clang', 50 + KICK_LANDS, 0.9]],
    );
    assert.ok(heard.every(([, at]) => at >= 50 && at < 50 + KICK_TAKES));
  });
});
