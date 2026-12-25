/**
 * A headless Chromium and its pages, for the scripts that have to play a page
 * rather than print it.
 */

import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { type Browser, start } from './chromium-process';
import {
<<<<<<< HEAD
  type Candidate,
  type Launched,
  launchesOf,
  noneSurvived,
  passedOver,
  PROBED_CORNER,
=======
  type Attempt,
  attemptsOf,
  type Candidate,
  middlePixel,
  misshown,
  noneSurvived,
  passedOver,
  PROBE_TIMEOUT_MS,
>>>>>>> origin/main
  rememberedVerdict,
  rememberVerdict,
  RGB,
  serveBlank,
  shownIn,
  SURVIVED,
  type Tried,
  verdictKey,
  WEBGPU_PROBE,
} from './webgpu-verdict';

import {
  chromiumCandidates,
  findChromium,
} from '@/kernel/scripts/lib/chromium';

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
  /** Counts as the visitor's own press, for what a page may do on nothing else, as taking the pointer. */
  readonly userGesture?: boolean;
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
    evaluate: async (
      expression,
      schema,
      { awaitPromise = false, userGesture = false } = {},
    ) => {
      const reply = Evaluated.parse(
        await send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise,
          userGesture,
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

<<<<<<< HEAD
const Captured = z.object({ data: z.string() });

/** A screenshot of `tab`, `how` being `Page.captureScreenshot`'s own parameters. */
export const shotOf = async ({ send }: Talking, how: object): Promise<Buffer> =>
  Buffer.from(
    Captured.parse(await send('Page.captureScreenshot', how)).data,
    'base64',
  );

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
 * a container without a GPU has; `launch(WEBGPU_FLAGS)` passes them.
=======
/**
 * Chromium's switches for WebGPU on SwiftShader's Vulkan, which is the adapter
 * a container without a GPU has. The ANGLE backend is `launch`'s to add, since
 * which one shows a WebGPU canvas differs between machines.
>>>>>>> origin/main
 */
export const WEBGPU_FLAGS: readonly string[] = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
];

/**
 * Starts Chromium with WebGL on the software rasterizer, which is what a
 * container without a GPU can draw a canvas game with, plus any `flags`. With
<<<<<<< HEAD
 * `WEBGPU_FLAGS` among them the browser is the first of `chromiumCandidates()`,
 * on the first of `ANGLES`, that shows what is presented to a WebGPU canvas, a
 * passed-over `PUPPETEER_EXECUTABLE_PATH` named on stderr and the verdict
 * cached under `tmp/`.
=======
 * `WEBGPU_FLAGS` among them, each of `chromiumCandidates()` is tried on every
 * one of `ANGLES`, and the first whose screenshot shows a WebGPU canvas wins; it
 * throws when none does. A passed-over `PUPPETEER_EXECUTABLE_PATH` is named on
 * stderr and the verdict cached under `tmp/` for as long as the winner's version
 * stands, since a browser updates in place.
>>>>>>> origin/main
 */
export async function launch(flags: readonly string[] = []): Promise<Browser> {
  return WEBGPU_FLAGS.every((flag) => flags.includes(flag))
    ? launchWebGpu(flags)
    : start({ binary: findChromium(), angle: 'swiftshader' }, flags);
}

async function launchWebGpu(flags: readonly string[]): Promise<Browser> {
  const given = process.env['PUPPETEER_EXECUTABLE_PATH'];
  const candidates = launchesOf(chromiumCandidates());
  const key = verdictKey(candidates, flags);
  const remembered = rememberedVerdict(key);
  if (remembered !== undefined) {
    const { notice, version, winner } = remembered;
    const browser = await start(winner.binary, [...flags, winner.angle]);
    if ((await versionOf(browser)) === version) {
      if (notice !== undefined) process.stderr.write(`${notice}\n`);
      return browser;
    }
    await browser.close();
  }

  const page = await serveBlank();
  const tried: Tried[] = [];
  try {
    const found = await firstSurviving(
      attemptsOf(candidates),
      flags,
      page.origin,
      tried,
    );
    if (found === undefined) throw new Error(noneSurvived(tried, given));
    const notice = passedOver(given, tried, found);
    if (notice !== undefined) process.stderr.write(`${notice}\n`);
<<<<<<< HEAD
    const { binary, angle, browser } = found;
    rememberVerdict(key, { winner: { binary, angle }, notice });
=======
    const { binary, angle, version, browser } = found;
    rememberVerdict(key, { winner: { binary, angle }, version, notice });
>>>>>>> origin/main
    return browser;
  } finally {
    page.close();
  }
}

/** What `browser` says it is, as `Chrome/159.0.8154.112`. */
async function versionOf(browser: Browser): Promise<string> {
  const { product } = z
    .object({ product: z.string() })
    .parse(await browser.send('Browser.getVersion'));
  return product;
}

/**
 * Launches each attempt in turn and keeps the first that passes the probe,
 * closing every other and adding it to `tried` with what it failed with.
 */
async function firstSurviving(
<<<<<<< HEAD
  candidates: readonly Launched[],
  flags: readonly string[],
  origin: string,
  tried: Tried[],
): Promise<(Candidate & { browser: Browser }) | undefined> {
  const [candidate, ...rest] = candidates;
  if (candidate === undefined) return undefined;
  let browser: Browser | undefined;
  let version: string | undefined;
  try {
    browser = await start(candidate, flags);
    const { product } = z
      .object({ product: z.string() })
      .parse(await browser.send('Browser.getVersion'));
    version = product;
    const failure = await probe(browser, origin);
    if (failure === undefined) return { ...candidate, version, browser };
    tried.push({ ...candidate, version, failure });
  } catch (error) {
    tried.push({
      ...candidate,
=======
  attempts: readonly Attempt[],
  flags: readonly string[],
  origin: string,
  tried: Tried[],
): Promise<(Required<Candidate> & { browser: Browser }) | undefined> {
  const [attempt, ...rest] = attempts;
  if (attempt === undefined) return undefined;
  let browser: Browser | undefined;
  let version: string | undefined;
  try {
    browser = await start(attempt.binary, [...flags, attempt.angle]);
    version = await versionOf(browser);
    const failure = await probe(browser, origin);
    if (failure === undefined) return { ...attempt, version, browser };
    tried.push({ ...attempt, version, failure });
  } catch (error) {
    tried.push({
      ...attempt,
>>>>>>> origin/main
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
<<<<<<< HEAD
  const asked = async (source: string): Promise<string> =>
    tab.evaluate(source, z.string(), { awaitPromise: true });
  const survived = await asked(WEBGPU_PROBE);
  const said =
    survived === SURVIVED
      ? await asked(
          shownIn(await shotOf(tab, { format: 'png', clip: PROBED_CORNER })),
        )
      : survived;
  await browser.send('Target.disposeBrowserContext', {
    browserContextId: tab.contextId,
  });
  if (said === SURVIVED && errors.length === 0) return undefined;
  return [said, ...errors].filter((line) => line !== SURVIVED).join('; ');
}

async function start(
  { binary, angle }: Launched,
  flags: readonly string[],
): Promise<Browser> {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const chrome = spawn(
    binary,
    [
      '--headless=new',
      '--no-sandbox',
      '--remote-debugging-port=0',
      `--use-angle=${angle}`,
      '--enable-unsafe-swiftshader',
      '--hide-scrollbars',
      `--user-data-dir=${profile}`,
      ...flags,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
=======
  const said = await tab.evaluate(WEBGPU_PROBE, z.string(), {
    awaitPromise: true,
  });
  if (said !== SURVIVED || errors.length > 0) {
    return [said, ...errors].filter((line) => line !== SURVIVED).join('; ');
  }
  const failure = await Promise.race([
    shownWrong(tab),
    sleep(PROBE_TIMEOUT_MS, 'no screenshot came', { ref: false }),
  ]);
  if (failure === undefined) {
    await browser.send('Target.disposeBrowserContext', {
      browserContextId: tab.contextId,
    });
  }
  return failure;
}

/** What a screenshot of the probe `tab` has just run shows amiss, if anything. */
async function shownWrong(tab: Tab): Promise<string | undefined> {
  const { data } = z
    .object({ data: z.string() })
    .parse(await tab.send('Page.captureScreenshot', { format: 'png' }));
  return misshown(
    await tab.evaluate(middlePixel(data), RGB, { awaitPromise: true }),
>>>>>>> origin/main
  );
}
