import { z } from 'zod';

<<<<<<< HEAD:src/cube/pages/cube/ui/world.test-kit.ts
import {
  type Entry,
  newsSchema,
  overlaid,
} from '@/cube/shared/backend-protocol';
import type { Identity } from '@/cube/features/account';
=======
import { type Entry, NEWS, overlaid } from '@/cube/shared/backend-protocol';
import type { Identity } from '@/cube/entities/player';
>>>>>>> origin/main:src/cube/features/link/model/fake-world.ts

import { openWorld } from './world';

const saidSchema = z.looseObject({ ask: z.number().optional() });

/** The server's end of the socket the page last opened. */
class FakeSocket extends EventTarget {
  static readonly OPEN = 1;
  static last: FakeSocket;
  static opened = 0;
  readyState = 0;
  readonly said: Array<z.infer<typeof saidSchema>> = [];

  constructor() {
    super();
    FakeSocket.last = this;
    FakeSocket.opened += 1;
  }

  send(text: string): void {
    if (text !== 'ping') {
      this.said.push(saidSchema.parse(JSON.parse(text)));
    }
  }

  close(): void {
    this.readyState = 3;
    this.dispatchEvent(new Event('close'));
  }

  open(): void {
    this.readyState = FakeSocket.OPEN;
    this.dispatchEvent(new Event('open'));
  }

  tell(news: object): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify(news) }),
    );
  }

  /** Answers what the page said last. */
  answer(denied?: string): void {
    const { ask } = this.said.at(-1) ?? {};
    this.tell(newsSchema.parse({ news: 'answer', ask, denied }));
  }
}

/** Stands in for the window's own listeners, which nothing here calls. */
const pageOnly = (): void => undefined;

/** A world over a socket this end of which is the test's, with `identity` signed in, built with `baked`. */
export function stoodUp(
  identity: Identity | null,
  baked: readonly Entry[] = [],
) {
  Object.assign(globalThis, {
    WebSocket: FakeSocket,
    addEventListener: pageOnly,
    removeEventListener: pageOnly,
    document: Object.assign(new EventTarget(), { hidden: false }),
  });
  let signedIn = identity;
  const listeners = new Set<() => void>();
  const signIn = (next: Identity | null): void => {
    signedIn = next;
    for (const listener of listeners) listener();
  };
  const world = openWorld(
    {
      identity: () => signedIn,
      renew: signIn,
      expire: (session) => {
        if (signedIn?.session === session) signIn(null);
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    overlaid(new Map(), baked),
  );
  const stop = world.attend();
  world.tend();
  return {
    world,
    stop,
    signIn,
    identity: () => signedIn,
    server: () => FakeSocket.last,
    sockets: () => FakeSocket.opened,
  };
}

/** Lets everything already promised be heard. */
export const settled = async (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });
