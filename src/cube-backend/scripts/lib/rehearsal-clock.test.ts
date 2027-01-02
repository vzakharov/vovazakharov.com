import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

import { pacedLoop } from '@/gpu/shared/frame';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import {
  pageOnClock,
  readAt,
  type RehearsalClock,
  SLOW_FRAME_MS,
} from './rehearsal-clock';

/** The machine's instant at which every page here opens. */
const OPENED = 1_000_000;

/** A socket as a page opens one, to nowhere. */
class Line extends EventTarget {
  static readonly OPEN = 1;
  readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }
}

/** A page on a clock `rate` times as fast as the machine's, on a display refreshing `everyMs` by the machine's. */
function pageAt(rate: number, everyMs: number) {
  let real = OPENED;
  let asked: Array<() => void> = [];
  const page = {
    drawn: 0,
    moved: 0,
    hurry: (next: RehearsalClock): unknown => next,
    drawOnly: (refreshes: number): unknown => refreshes,
    Date: { now: () => Math.floor(real) },
    performance: {},
    WebSocket: Line,
    MessageEvent,
    told: [] as unknown[],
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

  for (const rate of [1, 0])
    it(`draws as often as it is told and no more, on a clock at ${String(rate)}`, () => {
      const { page, refresh } = pageAt(rate, 1000 / 60);
      const drawn = looped(page);
      const over = (refreshes: number): number => {
        const before = drawn();
        for (let at = 0; at < refreshes; at += 1) refresh();
        return drawn() - before;
      };
      over(10);
      page.drawOnly(4);
      assert.equal(over(20), 4);
      page.drawOnly(Infinity);
      assert.equal(over(20), 20);
    });

  it('tells how far its frames moved the cube on, a slow one no farther than it can', () => {
    const { page, refresh, goAt } = pageAt(0.1, 50);
    looped(page);
    for (let at = 0; at < 10; at += 1) refresh();
    const before = page.moved;
    // Twenty seconds, of which the clock counts two.
    for (let at = 0; at < 400; at += 1) refresh();
    assert.ok(Math.abs(page.moved - before - 2000) < 20, String(page.moved));
    goAt(1);
    const quick = page.moved;
    refresh(5000);
    assert.equal(page.moved - quick, SLOW_FRAME_MS);
    goAt(0);
    refresh();
    const still = page.moved;
    refresh();
    assert.equal(page.moved, still);
  });

  it('has the world answer before every frame, and no other socket', () => {
    const { page, refresh } = pageAt(1, 1000 / 60);
    looped(page);
    const answered = [PRESENCE_SOCKET.path, '/elsewhere'].map((path) => {
      const line = new page.WebSocket(`ws://localhost${path}`);
      const heard: unknown[] = [];
      line.addEventListener('message', (event) => {
        assert.ok(event instanceof MessageEvent);
        heard.push(event.data);
      });
      return { line, heard };
    });
    refresh(60_000);
    refresh();
    answered[0]?.line.dispatchEvent(new Event('close'));
    refresh();
    assert.deepEqual(
      answered.map(({ heard }) => heard),
      [[PRESENCE_SOCKET.pong, PRESENCE_SOCKET.pong], []],
    );
    assert.equal(page.told.length, 0);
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
