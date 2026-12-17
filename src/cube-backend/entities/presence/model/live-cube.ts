import type {
  ResponseInit,
  WebSocketPair as Pair,
} from '@cloudflare/workers-types/index.ts';

import { MOVEMENT, PRESENCE_SOCKET } from '@/cube/shared/backend-protocol';

import { Rooms } from './rooms';

declare const WebSocketPair: typeof Pair;

const TIMEOUT_MS = 30_000;
const MAX_MESSAGE = 64 * 1024;

/** The live cube's Durable Object. A restart drops the sockets and their index together. */
export class LiveCube {
  readonly #rooms = new Rooms();

  fetch(): Response {
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    const visitor = this.#rooms.join(crypto.randomUUID(), (event) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(event));
    });
    let closed = false;
    let expiry: ReturnType<typeof setTimeout>;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(expiry);
      socket.close();
      visitor.close();
    };
    expiry = setTimeout(close, TIMEOUT_MS);
    let since = Date.now();
    let messages = 0;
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
        ++messages > 30 ||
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
      try {
        visitor.move(MOVEMENT.parse(JSON.parse(data)));
      } catch {
        close();
      }
    });
    const upgrade = { status: 101, webSocket: client } satisfies ResponseInit;
    return new Response(null, upgrade);
  }
}
