/**
 * A headless Chromium and its pages, for the scripts that have to play a page
 * rather than print it.
 */

import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { type Browser, start } from './chromium-process';
import {
  type Attempt,
  attemptsOf,
  type Candidate,
  middlePixel,
  misshown,
  noneSurvived,
  passedOver,
  PROBE_TIMEOUT_MS,
  rememberedVerdict,
  rememberVerdict,
  RGB,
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

/**
 * Chromium's switches for WebGPU on SwiftShader's Vulkan, which is the adapter
 * a container without a GPU has. The ANGLE backend is `launch`'s to add, since
 * which one shows a WebGPU canvas differs between machines.
 */
export const WEBGPU_FLAGS: readonly string[] = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
];

<<<<<<< HEAD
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

=======
>>>>>>> origin/main
/**
 * Starts Chromium with WebGL on the software rasterizer, which is what a
 * container without a GPU can draw a canvas game with, plus any `flags`. With
 * `WEBGPU_FLAGS` among them, each of `chromiumCandidates()` is tried on every
 * one of `ANGLES`, and the first whose screenshot shows a WebGPU canvas wins; it
 * throws when none does. A passed-over `PUPPETEER_EXECUTABLE_PATH` is named on
 * stderr and the verdict cached under `tmp/` for as long as the winner's version
 * stands, since a browser updates in place.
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
<<<<<<< HEAD
    const found = await firstSurviving(candidates, flags, page.origin, tried);
    if (found === undefined) throw new Error(noneSurvived(tried, named));
    const notice = passedOver(named, tried, found);
=======
    const found = await firstSurviving(
      attemptsOf(candidates),
      flags,
      page.origin,
      tried,
    );
    if (found === undefined) throw new Error(noneSurvived(tried, given));
    const notice = passedOver(given, tried, found);
>>>>>>> origin/main
    if (notice !== undefined) process.stderr.write(`${notice}\n`);
    const { binary, angle, version, browser } = found;
    rememberVerdict(key, { winner: { binary, angle }, version, notice });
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
  );
}
