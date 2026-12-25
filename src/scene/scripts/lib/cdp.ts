/**
 * A headless Chromium driven over the DevTools protocol with Node's own
 * `WebSocket`, for the scripts that have to play a page rather than print it:
 * the project keeps no Playwright or Puppeteer dependency.
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';

import {
    noneSurvived,
    passedOver,
    rememberedVerdict,
    rememberVerdict,
    serveBlank,
    SURVIVED,
    type Tried,
    verdictKey,
    WEBGPU_PROBE,
} from './webgpu-verdict';

import { given } from '@/kernel/scripts/lib/argv';
import {
    chromiumCandidates,
    findChromium,
} from '@/kernel/scripts/lib/chromium';

/** A reply to a command when it carries an `id`, an event when a `method`. */
const Message = z.object({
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

const Thrown = z.object({
  exceptionDetails: z.object({
    text: z.string(),
    exception: z.object({ description: z.string() }).optional(),
  }),
});
const Evaluated = z.object({
  result: z.object({ value: z.unknown().optional() }),
  exceptionDetails: z
    .object({ exception: z.object({ description: z.string() }).optional() })
    .optional(),
});

type EvaluateOptions = {
  /** Waits for the promise the expression returns and parses what it resolves to. */
  readonly awaitPromise?: boolean;
};

/** A page a script can read values out of. */
export type Evaluating = {
  /** The expression's value, parsed; a throw in the page — or, awaited, a rejection — rejects. */
  evaluate: <Parsed>(
    expression: string,
    schema: z.ZodType<Parsed>,
    options?: EvaluateOptions,
  ) => Promise<Parsed>;
};

/** A page a script can send commands to and hear events from. */
export type Talking = {
  /** Sends a command to this page. */
  send: (method: string, params?: object) => Promise<unknown>;
  /** Listens for an event from this page alone. */
  on: (event: string, listener: (params: unknown) => void) => void;
};

/** One page, in a browser context of its own so its storage is its own. */
export type Tab = Evaluating &
  Talking & {
    readonly contextId: string;
  };

/**
 * Opens a blank page with `Runtime` and `Page` enabled, handing the first line
 * of every uncaught exception in it to `onError` — a page's own errors never
 * reach the script otherwise.
 */
export async function openTab(
  browser: Browser,
  onError: (message: string) => void,
): Promise<Tab> {
  const { browserContextId: contextId } = z
    .object({ browserContextId: z.string() })
    .parse(await browser.send('Target.createBrowserContext'));
  const target = z.object({ targetId: z.string() }).parse(
    await browser.send('Target.createTarget', {
      url: 'about:blank',
      browserContextId: contextId,
    }),
  );
  const { sessionId } = z
    .object({ sessionId: z.string() })
    .parse(
      await browser.send('Target.attachToTarget', { ...target, flatten: true }),
    );
  const send = async (method: string, params: object = {}) =>
    browser.send(method, params, sessionId);
  const on: Tab['on'] = (event, listener) => {
    browser.on(event, (params, from) => {
      if (from === sessionId) listener(params);
    });
  };
  on('Runtime.exceptionThrown', (params) => {
    const { exceptionDetails } = Thrown.parse(params);
    const said =
      exceptionDetails.exception?.description ?? exceptionDetails.text;
    onError(said.split('\n')[0] ?? said);
  });
  await send('Runtime.enable');
  await send('Page.enable');
  // Next's own badge, which a dev server lays over a corner of every page.
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `{
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('nextjs-portal { display: none }');
      document.adoptedStyleSheets.push(sheet);
    }`,
  });
  return {
    contextId,
    send,
    on,
    evaluate: async (expression, schema, { awaitPromise = false } = {}) => {
      const reply = Evaluated.parse(
        await send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise,
        }),
      );
      if (reply.exceptionDetails) {
        throw new Error(
          `${expression}: ${reply.exceptionDetails.exception?.description ?? 'threw'}`,
        );
      }
      return schema.parse(reply.result.value);
    },
  };
}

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

/**
 * Chromium's switches for WebGPU on SwiftShader's Vulkan, which is the adapter
 * a container without a GPU has; `launch(WEBGPU_FLAGS)` passes them. ANGLE
 * runs on that same Vulkan: from Chrome 158 a WebGPU canvas finds no shared
 * image to present into with ANGLE on SwiftShader's GL, and its device drops
 * at the first shader.
 */
export const WEBGPU_FLAGS: readonly string[] = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
  '--use-angle=vulkan',
];

/**
 * `WEBGPU_FLAGS` with ANGLE left on SwiftShader's GL, for a container whose
 * Chromium presents nothing on ANGLE's Vulkan: there every screenshot of a
 * WebGPU canvas is black, with no error. `launch` takes these on trust, unprobed.
 */
const WEBGPU_GL_FLAGS: readonly string[] = WEBGPU_FLAGS.filter(
  (flag) => !flag.startsWith('--use-angle='),
);

/** `WEBGPU_FLAGS`, or, for a script given `--gl`, those that draw where they shoot black. */
export const webGpuFlagsAsked = (): readonly string[] =>
  given('gl') ? WEBGPU_GL_FLAGS : WEBGPU_FLAGS;

/** The ANGLE backend `launch` picks when its `flags` name none. */
const SOFTWARE_ANGLE = '--use-angle=swiftshader';

/**
 * Starts Chromium with WebGL on the software rasterizer, which is what a
 * container without a GPU can draw a canvas game with, plus any `flags`. With
 * `WEBGPU_FLAGS` among them the browser is the first of `chromiumCandidates()`
 * whose WebGPU device survives presenting to a canvas, a passed-over
 * `PUPPETEER_EXECUTABLE_PATH` named on stderr and the verdict cached under
 * `tmp/`.
 */
export async function launch(flags: readonly string[] = []): Promise<Browser> {
  return WEBGPU_FLAGS.every((flag) => flags.includes(flag))
    ? launchWebGpu(flags)
    : start(findChromium(), flags);
}

async function launchWebGpu(flags: readonly string[]): Promise<Browser> {
  const named = process.env['PUPPETEER_EXECUTABLE_PATH'];
  const candidates = chromiumCandidates();
  const key = verdictKey(candidates, flags);
  const remembered = rememberedVerdict(key);
  if (remembered !== undefined) {
    if (remembered.notice !== undefined) {
      process.stderr.write(`${remembered.notice}\n`);
    }
    return start(remembered.winner, flags);
  }

  const page = await serveBlank();
  const tried: Tried[] = [];
  try {
    const found = await firstSurviving(candidates, flags, page.origin, tried);
    if (found === undefined) throw new Error(noneSurvived(tried, named));
    const notice = passedOver(named, tried, found);
    if (notice !== undefined) process.stderr.write(`${notice}\n`);
    rememberVerdict(key, { winner: found.binary, notice });
    return found.browser;
  } finally {
    page.close();
  }
}

/**
 * Launches each candidate in turn and keeps the first that passes the probe,
 * closing every other and adding it to `tried` with what it failed with.
 */
async function firstSurviving(
  candidates: readonly string[],
  flags: readonly string[],
  origin: string,
  tried: Tried[],
): Promise<{ binary: string; version: string; browser: Browser } | undefined> {
  const [binary, ...rest] = candidates;
  if (binary === undefined) return undefined;
  let browser: Browser | undefined;
  let version: string | undefined;
  try {
    browser = await start(binary, flags);
    const { product } = z
      .object({ product: z.string() })
      .parse(await browser.send('Browser.getVersion'));
    version = product;
    const failure = await probe(browser, origin);
    if (failure === undefined) return { binary, version: product, browser };
    tried.push({ binary, version, failure });
  } catch (error) {
    tried.push({
      binary,
      version,
      failure: error instanceof Error ? error.message : String(error),
    });
  }
  await browser?.close();
  return firstSurviving(rest, flags, origin, tried);
}

/** Why `browser` fails `WEBGPU_PROBE`, or `undefined` when it passes. */
async function probe(
  browser: Browser,
  origin: string,
): Promise<string | undefined> {
  const errors: string[] = [];
  const tab = await openTab(browser, (message) => {
    errors.push(message);
  });
  const loaded = new Promise((resolve) => {
    tab.on('Page.loadEventFired', resolve);
  });
  await tab.send('Page.navigate', { url: origin });
  await loaded;
  const said = await tab.evaluate(WEBGPU_PROBE, z.string(), {
    awaitPromise: true,
  });
  await browser.send('Target.disposeBrowserContext', {
    browserContextId: tab.contextId,
  });
  if (said === SURVIVED && errors.length === 0) return undefined;
  return [said, ...errors].filter((line) => line !== SURVIVED).join('; ');
}

async function start(
  binary: string,
  flags: readonly string[],
): Promise<Browser> {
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
  const socket = new WebSocket(await endpoint(chrome));
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map<number, Pending>();
  const listeners = new Map<string, Listener[]>();
  socket.addEventListener('message', (event) => {
    const message = Message.parse(JSON.parse(String(event.data)));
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

  return {
    send: async (method, params, sessionId) =>
      new Promise((resolve, reject) => {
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
      socket.close();
      const exited = once(chrome, 'exit');
      chrome.kill();
      await exited;
      fs.rmSync(profile, { recursive: true, force: true });
    },
  };
}
