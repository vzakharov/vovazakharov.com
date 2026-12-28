import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

import { pacedLoop } from '@/gpu/shared/frame';

import { pageOnClock } from './rehearsal-clock';

/** The machine's instant at which every page here opens. */
const OPENED = 1_000_000;

/** A page on a clock going `rate` times as fast as the machine's, whose display refreshes `everyMs` of that. */
function pageAt(rate: number, everyMs: number) {
  let real = OPENED;
  let asked: Array<() => void> = [];
  const page = {
    drawn: 0,
    Date: { now: () => Math.floor(real) },
    performance: {},
    WebSocket: class {},
    requestAnimationFrame: (call: () => void): number => asked.push(call),
    cancelAnimationFrame: (id: number): number => id,
  };
  const clock = { real: OPENED, world: OPENED, rate };
  runInNewContext(pageOnClock(clock), Object.assign(page, { window: page }));
  return {
    page,
    refresh: (tookMs = everyMs): void => {
      const due = asked;
      asked = [];
      real += tookMs;
      for (const call of due) call();
    },
  };
}

describe('pageOnClock', () => {
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis;
  afterEach(() => {
    Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame });
  });

  for (const hertz of [60, 120]) {
    for (const rate of [1, 0.15, 0.1, 0]) {
      it(`counts no frame the pace holds back, at ${String(hertz)} Hz on a clock at ${String(rate)}`, () => {
        const { page, refresh } = pageAt(rate, 1000 / hertz);
        const { requestAnimationFrame: ask, cancelAnimationFrame: cancel } =
          page;
        Object.assign(globalThis, {
          requestAnimationFrame: ask,
          cancelAnimationFrame: cancel,
        });
        let drawn = 0;
        pacedLoop(() => {
          drawn += 1;
        }).start();
        // A refresh in a hundred is late, as one is whose shaders are compiled.
        for (let at = 1; at <= 10 * hertz; at += 1)
          refresh(at % 100 === 0 ? 1500 : undefined);
        assert.equal(drawn, page.drawn);
        // Ten seconds at the least, each of 60 frames by the clock.
        assert.ok(drawn >= 600 * (rate === 0 ? 1 : rate) * 0.95, String(drawn));
      });
    }
  }

  it('calls no frame that is cancelled, even by one of the same refresh', () => {
    const { page, refresh } = pageAt(1, 1000 / 60);
    const called: string[] = [];
    const later: number[] = [];
    page.requestAnimationFrame(() => {
      called.push('first');
      for (const id of later) page.cancelAnimationFrame(id);
    });
    later.push(
      page.requestAnimationFrame(() => {
        called.push('second');
      }),
    );
    refresh();
    refresh();
    assert.deepEqual(called, ['first']);
  });
});
