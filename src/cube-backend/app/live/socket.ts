import type { WebSocket as Socket } from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { errorFields, type Logger } from '@/backend/shared/log';

import { PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import type { World } from '@/cube-backend/widgets/world';

const TIMEOUT_MS = 30_000;
const MAX_MESSAGE = 64 * 1024;
const MESSAGES_A_SECOND = 30;

/**
 * Lets whoever is at the other end of `socket` into `world`, until they leave,
 * fall silent, or say too much or what makes no sense.
 */
export function admit(socket: Socket, world: World, log: Logger): void {
  const guest = world.join(
    (event) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(event));
    },
    () => {
      socket.close();
    },
  );
  let closed = false;
  let expiry: ReturnType<typeof setTimeout>;
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(expiry);
    socket.close();
    guest.close();
  };
  expiry = setTimeout(close, TIMEOUT_MS);
  let since = Date.now();
  let messages = 0;
  /** Settles once all that was said so far has been acted on. */
  let heard = Promise.resolve();
  const fail = (error: unknown): void => {
    if (!(error instanceof z.ZodError || error instanceof SyntaxError))
      log.error('failed', errorFields(error));
    close();
  };
  socket.addEventListener('close', close);
  socket.addEventListener('error', close);
  socket.addEventListener('message', ({ data }) => {
    if (closed) return;
    const now = Date.now();
    if (now - since >= 1000) {
      since = now;
      messages = 0;
    }
    if (
      ++messages > MESSAGES_A_SECOND ||
      typeof data !== 'string' ||
      data.length > MAX_MESSAGE
    ) {
      close();
      return;
    }
    clearTimeout(expiry);
    expiry = setTimeout(close, TIMEOUT_MS);
    if (data === PRESENCE_SOCKET.ping) {
      socket.send(PRESENCE_SOCKET.pong);
      return;
    }
    heard = heard
      .then(async () => (closed ? undefined : guest.hear(data)))
      .catch(fail);
  });
}
