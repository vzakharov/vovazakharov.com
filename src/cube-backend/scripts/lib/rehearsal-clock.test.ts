import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

import { pacedLoop } from '@/gpu/shared/frame';

import { pageOnClock, readAt, type RehearsalClock } from './rehearsal-clock';

/** The machine's instant at which every page here opens. */
const OPENED = 1_000_000;

/** A page on a clock `rate` times as fast as the machine's, on a display refreshing `everyMs` by the machine's. */
function pageAt(rate: number, everyMs: number) {
  let real = OPENED;
  let asked: Array<() => void> = [];
  const page = {
    drawn: 0,
    hurry: (next: RehearsalClock): unknown => next,
    Date: { now: () => Math.floor(real) },
    performance: {},
    WebSocket: class {},
    requestAnimationFrame: (call: () => void): number => asked.push(call),
    cancelAnimationFrame: (id: number): number => id,
  };
  let clock: RehearsalClock = { real: OPENED, world: OPENED, rate };
  runInNewContext(pageOnClock(clock), Object.assign(page, { window: page }));
  return {
    page,
    refresh: (tookMs = everyMs): void => {
      const due = asked;
      asked = [];
      real += tookMs;
      for (const call of due) call();
    },
    /** Has the page's clock go on from what it reads, at `next`. */
    goAt: (next: number): void => {
      clock = { real, world: readAt(clock, real), rate: next };
      page.hurry(clock);
    },
  };
}

/** Has the cube's loop run on `page`; answers with how many frames it has drawn. */
function looped({
  requestAnimationFrame,
  cancelAnimationFrame,
}: ReturnType<typeof pageAt>['page']): () => number {
  Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame });
  let drawn = 0;
  pacedLoop(() => {
    drawn += 1;
  }).start();
  return () => drawn;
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
        const drawn = looped(page);
        // A refresh in a hundred is late, as one is whose shaders are compiled.
        for (let at = 1; at <= 10 * hertz; at += 1)
          refresh(at % 100 === 0 ? 1500 : undefined);
        assert.equal(drawn(), page.drawn);
        // Ten seconds at the least, each of 60 frames by the clock.
        const least = 600 * (rate === 0 ? 1 : rate) * 0.95;
        assert.ok(drawn() >= least, String(drawn()));
      });
    }
  }

  it('goes on drawing whenever its clock is stopped, and once that goes again', () => {
    const { page, refresh, goAt } = pageAt(0.1, 1000 / 60);
    const drawn = looped(page);
    for (let stop = 1; stop <= 40; stop += 1) {
      for (let at = 0; at < 20 + stop; at += 1) refresh();
      const before = drawn();
      goAt(0);
      for (let at = 0; at < 8; at += 1) refresh();
      assert.ok(drawn() >= before + 7, `stop ${String(stop)}`);
      goAt(0.1);
    }
    assert.equal(drawn(), page.drawn);
  });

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
