/**
 * Where the render scripts find a browser.
 */

import fs from 'node:fs';
import path from 'node:path';

// test-reads: none -- the browsers installed

/**
 * The Playwright-managed builds whose directory starts with `prefix`, newest
 * first, each at every `[directory, binary]` a Playwright release has laid it
 * out as.
 */
function playwrightBuilds(
  prefix: string,
  layouts: ReadonlyArray<readonly [string, string]>,
): string[] {
  const root = process.env['PLAYWRIGHT_BROWSERS_PATH'];

  if (root === undefined || !fs.existsSync(root)) return [];

  return fs
    .readdirSync(root)
    .filter((name) => name.startsWith(prefix))
    .toSorted()
    .toReversed()
    .flatMap((name) =>
      layouts.map(([dir, binary]) => path.join(root, name, dir, binary)),
    );
}

/** Every full Chromium a render may take, in the order it prefers them. */
function fullBrowsers(): string[] {
  return [
    process.env['PUPPETEER_EXECUTABLE_PATH'],
    ...playwrightBuilds('chromium', [
      ['chrome-linux', 'chrome'],
      ['chrome-linux64', 'chrome'],
    ]),
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter((candidate): candidate is string => candidate !== undefined);
}

function headlessShells(): string[] {
  return playwrightBuilds('chromium_headless_shell', [
    ['chrome-linux', 'headless_shell'],
    ['chrome-headless-shell-linux64', 'chrome-headless-shell'],
  ]);
}

/**
 * Chromium is preinstalled in the agent environment and on most dev machines,
 * so a render is pointed at it rather than left to download its own.
 */
export function findChromium(): string {
  const candidates = fullBrowsers();
  const found = candidates.find((candidate) => fs.existsSync(candidate));

  if (found === undefined) {
    throw new Error(
      'No Chromium found. Set PUPPETEER_EXECUTABLE_PATH to a Chromium or ' +
        `Chrome binary. Looked at:\n  ${candidates.join('\n  ')}`,
    );
  }

  return found;
}

/**
 * The browser a bare `--screenshot` is taken with: Playwright's headless shell
 * where installed, since its full Chromium paints some 87 rows short of
 * `--window-size` and crops the bottom of a card.
 */
export function findScreenshotChromium(): string {
  const shell = headlessShells().find((candidate) => fs.existsSync(candidate));

  return shell ?? findChromium();
}

/**
 * Every browser on disk a script may fall back through, `findChromium()`'s
 * answer first: `PUPPETEER_EXECUTABLE_PATH` when set, the full builds newest
 * first, then the headless shells newest first. The variable leads rather than
 * excludes because the cloud image sets it in every session, to whichever
 * build it ships, which no one there chose and none can change.
 */
export function chromiumCandidates(): string[] {
  return [...new Set([...fullBrowsers(), ...headlessShells()])].filter(
    (candidate) => fs.existsSync(candidate),
  );
}
