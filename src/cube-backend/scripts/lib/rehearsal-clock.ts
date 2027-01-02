import { z } from 'zod';

import { PACED_RATE } from '@/gpu/shared/frame';

import { PRESENCE_SOCKET, SOCKET_LIMITS } from '@/cube/shared/backend-protocol';

/**
 * A clock that can be hurried, slowed and stopped: at the machine's instant
 * `real` it read `world`, and it goes `rate` times as fast since. Both are in
 * milliseconds since the epoch.
 */
export const rehearsalClockSchema = z.object({
  real: z.number(),
  world: z.number(),
  rate: z.number(),
});

export type RehearsalClock = z.infer<typeof rehearsalClockSchema>;

/** Where the rehearsal's Worker is told the time, answering with its beings. */
export const REHEARSAL_PATH = '/rehearsal';

export const readAt = (
  { real, world, rate }: RehearsalClock,
  now: number,
): number => Math.round(world + (now - real) * rate);

/**
 * The least a page's clock goes on by between two of its animation frames, in
 * milliseconds: too long for the cube's pace to hold the second back, and
 * shorter than a 60 Hz display takes.
 */
const REFRESH_MS = 750 / PACED_RATE;

/** How often a page says it is there, by the machine's time, in milliseconds. */
const THERE_MS = SOCKET_LIMITS.silence / 6;

/**
 * Page source that has a page's dates and what it times its frames by read
 * `clock`, till `window.hurry` gives it another: where that is behind what they
 * have read, they wait for it. Its display refreshes by `clock` too, or by the
 * machine's while that stands still, so the cube draws at every refresh.
 * `window.drawn` counts the frames handed out, one for each loop that asked:
 * the scene's and the map's alike. Given a number, `window.drawOnly` has it
 * hand out frames at that many refreshes more and then none. The page keeps what it hears from the world
 * in `window.told` and what it says of arcade machines in `window.sat`. It
 * tells the world it is there by the machine's time, as the world waits for
 * that: by its own, it would say nothing while its clock stands still, and be
 * taken for gone. Nor does the page take the world for gone when its clock
 * leaps: it has a pong at every clock it is given. A microphone does not stand
 * still with it, and what comes of one meanwhile is not told: to the world it
 * would be a flood in no time.
 */
export const pageOnClock = (clock: RehearsalClock): string => `(() => {
  const now = Date.now.bind(Date);
  const frame = requestAnimationFrame.bind(globalThis);
  let clock = ${JSON.stringify(clock)};
  const worlds = new Set();
  window.hurry = (next) => {
    clock = next;
    for (const world of worlds)
      world.dispatchEvent(new MessageEvent('message', { data: '${PRESENCE_SOCKET.pong}' }));
  };
  let latest = 0;
  const read = () => {
    latest = Math.max(latest, clock.world + (now() - clock.real) * clock.rate);
    return latest;
  };
  Date.now = () => Math.round(read());
  const began = read();
  performance.now = () => read() - began;
  window.drawn = 0;
  const asked = new Map();
  let asks = 0;
  let left = Infinity;
  window.drawOnly = (refreshes) => { left = refreshes; };
  let refreshed = -Infinity;
  let seen = -Infinity;
  const refresh = () => {
    frame(refresh);
    if (left <= 0 || asked.size === 0) return;
    const time = performance.now();
    const isStill = time === seen;
    seen = time;
    if (!isStill && time < refreshed + ${String(REFRESH_MS)}) return;
    refreshed = time;
    left -= 1;
    for (const [id, call] of [...asked]) {
      if (!asked.delete(id)) continue;
      window.drawn += 1;
      call(time);
    }
  };
  frame(refresh);
  globalThis.requestAnimationFrame = (call) => {
    asks += 1;
    asked.set(asks, call);
    return asks;
  };
  globalThis.cancelAnimationFrame = (id) => { asked.delete(id); };
  window.told = [];
  window.sat = [];
  const Socket = WebSocket;
  const isWorlds = ({ url }) => url.endsWith('${PRESENCE_SOCKET.path}');
  globalThis.WebSocket = class extends Socket {
    constructor(...given) {
      super(...given);
      if (!isWorlds(this)) return;
      worlds.add(this);
      this.addEventListener('message', ({ data }) => {
        if (data !== '${PRESENCE_SOCKET.pong}') window.told.push(JSON.parse(data));
      });
      const there = setInterval(() => {
        if (this.readyState === Socket.OPEN) this.send('${PRESENCE_SOCKET.ping}');
      }, ${String(THERE_MS)});
      this.addEventListener('close', () => {
        clearInterval(there);
        worlds.delete(this);
      });
    }
    send(data) {
      const isSaid = isWorlds(this) && data !== '${PRESENCE_SOCKET.ping}';
      const said = isSaid ? JSON.parse(data) : {};
      if ('talk' in said && clock.rate === 0) return;
      super.send(data);
      if ('seat' in said) window.sat.push(said);
    }
  };
})()`;
