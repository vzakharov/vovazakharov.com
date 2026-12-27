import { z } from 'zod';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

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
 * Page source that has a page's dates and what it times its frames by read
 * `clock`, till `window.hurry` gives it another: where that is behind what they
 * have read, they wait for it. The page counts its frames in `window.drawn`, and
 * keeps what it hears from the world in `window.told` and what it says of
 * arcade machines in `window.sat`.
 */
export const pageOnClock = (clock: RehearsalClock): string => `(() => {
  const now = Date.now.bind(Date);
  const frame = requestAnimationFrame.bind(globalThis);
  let clock = ${JSON.stringify(clock)};
  window.hurry = (next) => { clock = next; };
  let latest = 0;
  const read = () => {
    latest = Math.max(latest, clock.world + (now() - clock.real) * clock.rate);
    return latest;
  };
  Date.now = () => Math.round(read());
  const began = read();
  performance.now = () => read() - began;
  window.drawn = 0;
  globalThis.requestAnimationFrame = (call) => frame(() => {
    window.drawn += 1;
    call(performance.now());
  });
  window.told = [];
  window.sat = [];
  const Socket = WebSocket;
  globalThis.WebSocket = class extends Socket {
    constructor(...given) {
      super(...given);
      this.addEventListener('message', ({ data }) => {
        if (!this.url.endsWith('${PRESENCE_SOCKET.path}') || data === '${PRESENCE_SOCKET.pong}') return;
        window.told.push(JSON.parse(data));
      });
    }
    send(data) {
      super.send(data);
      if (!this.url.endsWith('${PRESENCE_SOCKET.path}') || data === '${PRESENCE_SOCKET.ping}') return;
      const said = JSON.parse(data);
      if ('seat' in said) window.sat.push(said);
    }
  };
})()`;
