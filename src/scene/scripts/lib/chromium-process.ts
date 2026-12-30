/**
 * A headless Chromium's process, driven over the DevTools protocol with Node's
 * own `WebSocket`: the project keeps no Playwright or Puppeteer dependency.
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';

import type { WithUrl } from '@/kernel/shared/typings';

import { freePort } from '@/kernel/scripts/lib/page-server';

// test-reads: none -- a browser, only when run

/** A reply to a command when it carries an `id`, an event when a `method`. */
const messageSchema = z.object({
  id: z.number().optional(),
  method: z.string().optional(),
  params: z.unknown().optional(),
  result: z.unknown().optional(),
  error: z.object({ message: z.string() }).optional(),
  sessionId: z.string().optional(),
});

type Pending = {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
};

type Listener = (params: unknown, sessionId: string | undefined) => void;

export type Browser = {
  /** Sends a command, to a page when `sessionId` names its session. */
  send: (
    method: string,
    params?: object,
    sessionId?: string,
  ) => Promise<unknown>;
  on: (event: string, listener: Listener) => void;
  /** Stops Chromium and removes its profile once it has exited. */
  close: () => Promise<void>;
};

/** The DevTools endpoint Chromium prints to stderr once it listens. */
async function endpoint(chrome: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    let seen = '';
    chrome.stderr?.on('data', (chunk: Buffer) => {
      seen += chunk.toString();
      const url = /DevTools listening on (ws:\/\/\S+)/.exec(seen)?.[1];
      if (url !== undefined) resolve(url);
    });
    chrome.once('exit', (code) => {
      reject(
        new Error(
          `Chromium exited (${String(code)}) before listening:\n${seen}`,
        ),
      );
    });
  });
}

/** The ANGLE backend `start` picks when its `flags` name none. */
const SOFTWARE_ANGLE = '--use-angle=swiftshader';

/** A running Chromium: where its DevTools are reached from here, and how to end it. */
type Running = WithUrl & {
  stop: () => Promise<void>;
};

async function startLocal(
  binary: string,
  flags: readonly string[],
): Promise<Running> {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const angle = flags.some((flag) => flag.startsWith('--use-angle='))
    ? []
    : [SOFTWARE_ANGLE];
  const chrome = spawn(
    binary,
    [
      '--headless=new',
      '--no-sandbox',
      '--remote-debugging-port=0',
      ...angle,
      '--enable-unsafe-swiftshader',
      '--hide-scrollbars',
      `--user-data-dir=${profile}`,
      ...flags,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  return {
    url: await endpoint(chrome),
    stop: async () => {
      const exited = once(chrome, 'exit');
      chrome.kill();
      await exited;
      fs.rmSync(profile, { recursive: true, force: true });
    },
  };
}

/**
 * Starts Chromium on the rented machine `ssh` reaches. Its DevTools port comes
 * here, and what it loads from `localhost` goes by a proxy back to here, so that
 * is this machine's in a page too. It runs for as long as the connection's stdin stays
 * open.
 */
async function startRented(
  ssh: readonly string[],
  flags: readonly string[],
): Promise<Running> {
  // Free here, which on a machine that runs nothing else is free there too.
  const [here, there, proxy] = await Promise.all([
    freePort(),
    freePort(),
    freePort(),
  ]);
  const back = `127.0.0.1:${String(proxy)}`;
  const chrome = spawn(
    'ssh',
    [
      '-L',
      `127.0.0.1:${String(here)}:127.0.0.1:${String(there)}`,
      '-R',
      back,
      ...ssh,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );
  const all = [
    `--remote-debugging-port=${String(there)}`,
    `--proxy-server=socks5://${back}`,
    // Localhost alone goes by the proxy: the last rule that fits decides.
    '--proxy-bypass-list=*;<-loopback>',
    ...flags,
  ];
  chrome.stdin.write(`${all.join('\n')}\n\n`);
  const url = new URL(await endpoint(chrome));
  url.port = String(here);
  return {
    url: url.href,
    stop: async () => {
      if (chrome.exitCode !== null) return;
      const exited = once(chrome, 'exit');
      chrome.stdin.end();
      await exited;
    },
  };
}

/** Starts `binary`, and resolves once it can be sent commands. */
export const start = async (
  binary: string,
  flags: readonly string[],
): Promise<Browser> => driven(await startLocal(binary, flags));

/** `start`, for the browser of the rented machine `ssh` reaches. */
export const startThere = async (
  ssh: readonly string[],
  flags: readonly string[],
): Promise<Browser> => driven(await startRented(ssh, flags));

async function driven({ url, stop }: Running): Promise<Browser> {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map<number, Pending>();
  const listeners = new Map<string, Listener[]>();
  socket.addEventListener('message', (event) => {
    const message = messageSchema.parse(JSON.parse(String(event.data)));
    if (message.id !== undefined) {
      const waiting = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) waiting?.reject(new Error(message.error.message));
      else waiting?.resolve(message.result);
      return;
    }
    for (const listener of listeners.get(message.method ?? '') ?? []) {
      listener(message.params, message.sessionId);
    }
  });

  // A browser that goes of itself answers nothing more, so whoever waits on it
  // is told rather than left to wait.
  let isClosing = false;
  let gone: Error | undefined;
  socket.addEventListener('close', () => {
    if (isClosing) return;
    gone = new Error('The browser went away');
    for (const { reject } of pending.values()) reject(gone);
    pending.clear();
  });

  return {
    send: async (method, params, sessionId) =>
      new Promise((resolve, reject) => {
        if (gone) {
          reject(gone);
          return;
        }
        const id = nextId++;
        pending.set(id, { resolve, reject });
        socket.send(
          JSON.stringify({ id, method, params: params ?? {}, sessionId }),
        );
      }),
    on: (event, listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
    },
    close: async () => {
      isClosing = true;
      socket.close();
      await stop();
    },
  };
}
