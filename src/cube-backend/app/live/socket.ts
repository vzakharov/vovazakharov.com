import { z } from 'zod';

import type { CanClose } from '@/kernel/shared/typings';

import { errorFields, type Logger } from '@/backend/shared/log';

import { PRESENCE_SOCKET, SOCKET_LIMITS } from '@/cube/shared/backend-protocol';

import type { World } from '@/cube-backend/widgets/world';

/** A socket, as much of it as is used here. */
type Line = CanClose & {
  readonly readyState: number;
  send: (text: string) => void;
  addEventListener: ((type: 'close' | 'error', heard: () => void) => void) &
    ((type: 'message', heard: (event: { data: unknown }) => void) => void);
};

type Joined = { join: World['join'] };

/**
 * Lets whoever is at the other end of `socket` into `world`, until they leave,
 * go past `SOCKET_LIMITS` or say what makes no sense.
 */
export function admit(socket: Line, world: Joined, log: Logger): void {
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
  expiry = setTimeout(close, SOCKET_LIMITS.silence);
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
    if (now - since >= SOCKET_LIMITS.messages.within) {
      since = now;
      messages = 0;
    }
    if (
      ++messages > SOCKET_LIMITS.messages.most ||
      typeof data !== 'string' ||
      data.length > SOCKET_LIMITS.characters
    ) {
      close();
      return;
    }
    clearTimeout(expiry);
    expiry = setTimeout(close, SOCKET_LIMITS.silence);
    if (data === PRESENCE_SOCKET.ping) {
      socket.send(PRESENCE_SOCKET.pong);
      return;
    }
    heard = heard
      .then(async () => (closed ? undefined : guest.hear(data)))
      .catch(fail);
  });
}
