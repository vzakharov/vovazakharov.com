import {
  type Command,
  CUBE_BACKEND,
  type Filming,
  type Hearing,
  type Movement,
  PRESENCE_SOCKET,
  type Seating,
  type Talking,
} from '@/cube/shared/backend-protocol';

const PING_MS = 10_000;
const FIRST_RETRY_MS = 1000;
const LAST_RETRY_MS = 30_000;

type Listeners = {
  /** A connection stands, with nothing yet said over it. */
  opened: () => void;
  /** What the server says, pongs aside. */
  heard: (text: string) => void;
  /** The connection is gone, whichever side ended it. */
  closed: () => void;
};

/**
 * One socket to the cube's Worker, kept up by `tend` for as long as somebody
 * calls it every frame, each retry further off than the last.
 */
export function worldSocket({ opened, heard, closed }: Listeners) {
  let socket: WebSocket | null = null;
  let retryAt = 0;
  let retryIn = FIRST_RETRY_MS;
  let pinged = 0;
  let ponged = 0;

  const leave = (): void => {
    const current = socket;
    if (current === null) return;
    socket = null;
    current.close();
    closed();
  };
  const backOff = (): void => {
    retryAt = performance.now() + retryIn;
    retryIn = Math.min(retryIn * 2, LAST_RETRY_MS);
  };
  const connect = (now: number): void => {
    const live = new WebSocket(
      `${CUBE_BACKEND.replace(/^http/, 'ws')}${PRESENCE_SOCKET.path}`,
    );
    socket = live;
    pinged = now;
    ponged = now;
    live.addEventListener('open', () => {
      if (socket === live) opened();
    });
    live.addEventListener('close', () => {
      if (socket !== live) return;
      leave();
      backOff();
    });
    live.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      if (socket !== live || typeof data !== 'string') return;
      if (data === PRESENCE_SOCKET.pong) {
        ponged = performance.now();
        retryIn = FIRST_RETRY_MS;
      } else heard(data);
    });
  };
  const isOpen = (): boolean => socket?.readyState === WebSocket.OPEN;

  return {
    tend: (): void => {
      const now = performance.now();
      if (socket === null) {
        if (now >= retryAt) connect(now);
      } else if (now - ponged > 2 * PING_MS) {
        leave();
        backOff();
      } else if (isOpen() && now - pinged >= PING_MS) {
        socket.send(PRESENCE_SOCKET.ping);
        pinged = now;
      }
    },
    isOpen,
    /** Whether `said` went out; nothing waits for a connection. */
    send: (
      said: Command | Movement | Filming | Hearing | Seating | Talking,
    ): boolean => {
      if (socket === null || !isOpen()) return false;
      socket.send(JSON.stringify(said));
      return true;
    },
    leave,
  };
}
